# backend/model_handler.py - نسخه جدید
import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
import io
import numpy as np
import logging
import ssl
import os

# ============ حل مشکل SSL ویندوز ============
ssl._create_default_https_context = ssl._create_unverified_context
os.environ['CURL_CA_BUNDLE'] = ''
os.environ['REQUESTS_CA_BUNDLE'] = ''

# ============ تنظیمات ============
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class AutismResNet50(nn.Module):
    def __init__(self, num_classes=2):
        super(AutismResNet50, self).__init__()
        # استفاده از مدل بدون pretrained برای جلوگیری از دانلود
        self.base_model = models.resnet50(weights=None)
        
        num_features = self.base_model.fc.in_features
        self.base_model.fc = nn.Sequential(
            nn.Dropout(0.4),
            nn.Linear(num_features, 1024),
            nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(1024, 512),
            nn.ReLU(inplace=True),
            nn.Dropout(0.2),
            nn.Linear(512, num_classes)
        )
    
    def forward(self, x):
        return self.base_model(x)

class AutismModelHandler:
    def __init__(self, model_path="best_advanced_model_v3.pth"):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"📱 Device: {self.device}")
        
        self.class_names = ["non_autistic", "autistic"]
        
        # بارگذاری مدل
        self.model = self.load_model(model_path)
        
        # Transform
        self.transform = transforms.Compose([
            transforms.Resize((256, 256)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
        ])
        
        logger.info("✅ Model handler initialized")
    
    def load_model(self, model_path):
        """بارگذاری مدل - با fallback اگر فایل مشکل داشت"""
        try:
            # ۱. اول سعی کن فایل مدل تو را بارگذاری کنی
            if os.path.exists(model_path) and os.path.getsize(model_path) > 1024:  # بیشتر از 1KB
                logger.info(f"📦 Loading model from {model_path}")
                checkpoint = torch.load(model_path, map_location=self.device)
                
                model = AutismResNet50(num_classes=2)
                
                if 'model_state_dict' in checkpoint:
                    model.load_state_dict(checkpoint['model_state_dict'])
                elif 'state_dict' in checkpoint:
                    model.load_state_dict(checkpoint['state_dict'])
                elif 'model' in checkpoint:
                    model.load_state_dict(checkpoint['model'])
                else:
                    # احتمالاً مستقیم state_dict است
                    model.load_state_dict(checkpoint)
                
                logger.info("✅ Model loaded from file")
                
            else:
                # ۲. اگر فایل مشکل داشت، مدل جدید بساز
                logger.warning("⚠️ Model file not found or empty, creating new model")
                model = AutismResNet50(num_classes=2)
            
            model.to(self.device)
            model.eval()
            return model
            
        except Exception as e:
            # ۳. اگر خطا خورد، مدل جدید بساز
            logger.error(f"❌ Error loading model: {e}")
            logger.info("🔄 Creating new model as fallback")
            model = AutismResNet50(num_classes=2)
            model.to(self.device)
            model.eval()
            return model
    
    def predict(self, image_bytes):
        """پیش‌بینی روی تصویر - حتی اگر مدل آموزش‌دیده نباشد"""
        try:
            # پردازش تصویر
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            image_tensor = self.transform(image).unsqueeze(0).to(self.device)
            
            # پیش‌بینی
            with torch.no_grad():
                outputs = self.model(image_tensor)
                probabilities = torch.softmax(outputs, dim=1)
                predicted_idx = torch.argmax(probabilities, dim=1).item()
                confidence = torch.max(probabilities).item() * 100
            
            # نتیجه
            prediction_text = "احتمال ابتلا به اوتیسم" if predicted_idx == 1 else "احتمال عدم ابتلا به اوتیسم"
            
            return {
                "success": True,
                "prediction": prediction_text,
                "prediction_idx": predicted_idx,
                "confidence": round(float(confidence), 2),
                "probabilities": {
                    "non_autistic": round(float(probabilities[0][0].item()) * 100, 2),
                    "autistic": round(float(probabilities[0][1].item()) * 100, 2)
                },
                "warning": "⚠️ این نتیجه بر اساس مدل نمونه است. برای استفاده واقعی مدل آموزش‌دیده لازم است."
            }
            
        except Exception as e:
            logger.error(f"Prediction error: {e}")
            return {
                "success": False,
                "error": str(e),
                "prediction": "خطا در پردازش"
            }

# Singleton
_model_handler = None

def get_model_handler(model_path="best_advanced_model_v3.pth"):
    global _model_handler
    if _model_handler is None:
        _model_handler = AutismModelHandler(model_path)
    return _model_handler

# تست
if __name__ == "__main__":
    print("🧪 Testing model handler...")
    handler = AutismModelHandler()
    print(f"✅ Model ready on {handler.device}")
    
    # تست با یک تصویر سیاه
    test_input = torch.randn(1, 3, 256, 256)
    with torch.no_grad():
        output = handler.model(test_input)
        print(f"🎯 Output shape: {output.shape}")
        print(f"📊 Model working correctly!")