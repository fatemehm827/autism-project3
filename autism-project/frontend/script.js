// frontend/script.js - نسخه کامل و اصلاح شده (شامل بارگذاری DSM-5)
// عناصر DOM
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const analyzeBtn = document.getElementById('analyzeBtn');
const resultPlaceholder = document.getElementById('resultPlaceholder');
const resultContent = document.getElementById('resultContent');
const confidenceBadge = document.getElementById('confidenceBadge');
const predictionValue = document.getElementById('predictionValue');

// عناصر احتمال که در HTML تعریف شدند
const probNormal = document.getElementById('probNormal');
const probAutism = document.getElementById('probAutism');
const meterFillNormal = document.getElementById('meterFillNormal');
const meterFillAutism = document.getElementById('meterFillAutism');

const explanationText = document.getElementById('explanationText');
const resetBtn = document.getElementById('resetBtn');
const saveBtn = document.getElementById('saveBtn');

// حالت‌های برنامه
let currentFile = null;
const API_URL = 'http://localhost:8001/predict';

// رویدادها
uploadBtn.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('click', (e) => {
    // جلوگیری از تریگر شدن در صورت کلیک روی دکمه یا لینک
    if (e.target.id !== 'uploadBtn' && e.target.parentElement.id !== 'uploadBtn') {
        fileInput.click();
    }
});
fileInput.addEventListener('change', handleFileSelect);
analyzeBtn.addEventListener('click', analyzeImage);
resetBtn.addEventListener('click', resetAll);

// درگ و دراپ
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#182848';
    uploadArea.style.backgroundColor = '#eef2ff';
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '#4b6cb7';
    uploadArea.style.backgroundColor = '#f8fafd';
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#4b6cb7';
    uploadArea.style.backgroundColor = '#f8fafd';
    
    if (e.dataTransfer.files.length) {
        fileInput.files = e.dataTransfer.files;
        handleFileSelect();
    }
});

// توابع
function handleFileSelect() {
    if (fileInput.files.length === 0) return;
    
    currentFile = fileInput.files[0];
    
    // بررسی نوع فایل
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(currentFile.type)) {
        alert('لطفاً فقط فایل‌های تصویری (JPG, PNG, JPEG) انتخاب کنید.');
        resetAll();
        return;
    }
    
    // بررسی حجم فایل (حداکثر 5MB)
    if (currentFile.size > 5 * 1024 * 1024) {
        alert('حجم فایل نباید بیشتر از 5 مگابایت باشد.');
        resetAll();
        return;
    }
    
    // نمایش اطلاعات فایل
    fileName.textContent = currentFile.name;
    fileSize.textContent = formatFileSize(currentFile.size);
    
    // نمایش پیش‌نمایش تصویر
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewContainer.classList.add('show');
        analyzeBtn.disabled = false;
    };
    reader.readAsDataURL(currentFile);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function analyzeImage() {
    if (!currentFile) return;
    
    // نمایش لودر
    showLoader();
    
    // ایجاد FormData برای ارسال فایل
    const formData = new FormData();
    formData.append('file', currentFile);
    
    try {
        console.log('📤 ارسال درخواست به سرور:', API_URL);
        
        // ارسال درخواست به API
        const response = await fetch(API_URL, {
            method: 'POST',
            body: formData
        });
        
        console.log('📥 وضعیت پاسخ:', response.status, response.statusText);
        
        // دریافت پاسخ به صورت متن برای دیباگ
        const responseText = await response.text();
        console.log('📝 پاسخ خام:', responseText.substring(0, 200) + '...');
        
        let result;
        try {
            result = JSON.parse(responseText);
            console.log('✅ JSON پارس شد:', result);
        } catch (e) {
            console.error('❌ خطا در پارس JSON:', e);
            throw new Error('پاسخ سرور نامعتبر است');
        }
        
        if (!response.ok) {
            throw new Error(`خطای سرور: ${response.status} - ${result.error || 'خطای ناشناخته'}`);
        }
        
        // نمایش نتایج
        displayResults(result);
        
    } catch (error) {
        console.error('🚨 خطای کامل:', error);
        
        // نمایش خطا در UI
        predictionValue.textContent = 'خطا در تحلیل تصویر';
        predictionValue.style.color = '#dc3545';
        confidenceBadge.innerHTML = 'اطمینان: <span>0%</span>';
        explanationText.textContent = error.message || 'مشکلی در ارتباط با سرور پیش آمده است. لطفاً دوباره تلاش کنید.';
        
        // مخفی کردن لودر
        hideLoader();
        resultPlaceholder.style.display = 'none';
        resultContent.classList.add('show');
    }
}

function displayResults(result) {
    // مخفی کردن لودر
    hideLoader();
    resultPlaceholder.style.display = 'none';
    resultContent.classList.add('show');
    
    // حالت ۱: اگر API جدید (با success: true و ساختار استاندارد)
    if (result.success === true) {
        const prediction = result.prediction || "در حال پردازش";
        const confidence = result.confidence || 0;
        const normalProb = result.probabilities?.normal || 0;
        const autismProb = result.probabilities?.autism || 0;
        const explanation = result.explanation || "این نتیجه بر اساس مدل هوش مصنوعی آموزش‌دیده بر روی مجموعه داده‌های محدود به دست آمده است. لطفاً برای تشخیص قطعی با متخصص اطفال یا روانپزشک کودک مشورت نمایید.";
        
        // به‌روزرسانی UI
        predictionValue.textContent = prediction;
        confidenceBadge.innerHTML = `اطمینان: <span>${confidence.toFixed(1)}%</span>`;
        explanationText.textContent = explanation;
        
        // به‌روزرسانی مترهای احتمال
        const normalPercent = normalProb; 
        const autismPercent = autismProb; 
        
        probNormal.textContent = `${normalPercent.toFixed(1)}%`;
        probAutism.textContent = `${autismPercent.toFixed(1)}%`;
        
        // انیمیشن پر شدن مترها
        setTimeout(() => {
            meterFillNormal.style.width = `${normalPercent}%`;
            meterFillAutism.style.width = `${autismPercent}%`;
        }, 100);
        
        // رنگ‌بندی براساس نوع تشخیص
        if (prediction.includes('اوتیسم')) {
            predictionValue.style.color = '#dc3545'; // قرمز
        } else if (prediction.includes('عدم ابتلا') || prediction.includes('عادی')) {
            predictionValue.style.color = '#28a745'; // سبز
        } else {
            predictionValue.style.color = '#333'; // مشکی
        }
    }
    // حالت ۲: اگر خطا (حالت success: false)
    else if (result.success === false) {
        predictionValue.textContent = result.prediction || "خطا در تحلیل تصویر";
        predictionValue.style.color = '#dc3545';
        confidenceBadge.innerHTML = `اطمینان: <span>0%</span>`;
        explanationText.textContent = result.error || "مشکلی در پردازش تصویر رخ داده است.";
        
        // ریست مترها
        probNormal.textContent = '0%';
        probAutism.textContent = '0%';
        meterFillNormal.style.width = '0%';
        meterFillAutism.style.width = '0%';
    }
    // حالت ۳: ساختار قدیمی (fallback - برای سازگاری)
    else {
        // سعی کن داده‌ها را از ساختارهای مختلف استخراج کن
        const prediction = result.prediction || result.message || "نتیجه نامشخص";
        const confidence = result.confidence || result.probability || 0;
        
        // فرض می‌کنیم در ساختار قدیمی، احتمال‌ها به صورت اعشار (۰ تا ۱) هستند
        let normalPercent = 0;
        let autismPercent = 0;
        
        if (result.probabilities) {
            if (typeof result.probabilities.normal === 'number') {
                normalPercent = result.probabilities.normal > 1 ? result.probabilities.normal : result.probabilities.normal * 100;
            }
            if (typeof result.probabilities.autism === 'number') {
                autismPercent = result.probabilities.autism > 1 ? result.probabilities.autism : result.probabilities.autism * 100;
            }
        } else if (Array.isArray(result.probabilities) && result.probabilities.length >= 2) {
            normalPercent = result.probabilities[0] * 100 || 0;
            autismPercent = result.probabilities[1] * 100 || 0;
        } else {
            // اگر نتوانستیم احتمال‌های تفکیکی را پیدا کنیم، از اطمینان کل استفاده می‌کنیم
            autismPercent = (prediction.includes('اوتیسم') ? confidence : (100 - confidence));
            normalPercent = 100 - autismPercent;
        }

        // به‌روزرسانی UI
        predictionValue.textContent = prediction;
        confidenceBadge.innerHTML = `اطمینان: <span>${confidence.toFixed(1)}%</span>`;
        probNormal.textContent = `${normalPercent.toFixed(1)}%`;
        probAutism.textContent = `${autismPercent.toFixed(1)}%`;
        
        // انیمیشن مترها
        setTimeout(() => {
            meterFillNormal.style.width = `${normalPercent}%`;
            meterFillAutism.style.width = `${autismPercent}%`;
        }, 100);
        
        explanationText.textContent = "تحلیل کامل شد. (ساختار پاسخ API قدیمی)";
    }
    
    // فعال کردن دکمه ذخیره
    saveBtn.disabled = false;
}

function showLoader() {
    // ایجاد لودر اگر وجود ندارد
    if (!document.querySelector('.loader')) {
        const loader = document.createElement('div');
        loader.className = 'loader';
        loader.innerHTML = `
            <div class="spinner"></div>
            <p>در حال تحلیل تصویر... لطفاً صبر کنید</p>
        `;
        resultPlaceholder.style.display = 'none';
        // قرار دادن لودر قبل از resultContent
        resultContent.parentNode.insertBefore(loader, resultContent);
    }
}

function hideLoader() {
    const loader = document.querySelector('.loader');
    if (loader) {
        loader.remove();
    }
}

function resetAll() {
    // ریست تمام حالت‌ها
    fileInput.value = '';
    currentFile = null;
    previewImage.src = '';
    previewContainer.classList.remove('show');
    analyzeBtn.disabled = true;
    resultContent.classList.remove('show');
    resultPlaceholder.style.display = 'block';
    hideLoader(); // اطمینان از حذف لودر
    
    // ریست مقادیر
    fileName.textContent = 'هیچ فایلی انتخاب نشده';
    fileSize.textContent = '-';
    predictionValue.textContent = 'در حال پردازش...';
    predictionValue.style.color = '';
    confidenceBadge.innerHTML = 'اطمینان: <span>--%</span>';
    
    // ریست مترهای احتمال
    probNormal.textContent = '0%';
    probAutism.textContent = '0%';
    meterFillNormal.style.width = '0%';
    meterFillAutism.style.width = '0%';
    
    explanationText.textContent = 'این نتیجه بر اساس مدل هوش مصنوعی آموزش‌دیده بر روی مجموعه داده‌های محدود به دست آمده است. لطفاً برای تشخیص قطعی با متخصص اطفال یا روانپزشک کودک مشورت نمایید.';
    saveBtn.disabled = true;
}

// دکمه ذخیره (نمونه اولیه)
saveBtn.addEventListener('click', () => {
    const normalProbText = probNormal.textContent;
    const autismProbText = probAutism.textContent;

    // ایجاد گزارش
    const report = {
        تاریخ: new Date().toLocaleString('fa-IR'),
        فایل: fileName.textContent,
        پیش‌بینی: predictionValue.textContent,
        اطمینان: document.querySelector('#confidenceBadge span').textContent,
        احتمال_عادی: normalProbText,
        احتمال_اوتیسم: autismProbText,
        توضیحات: explanationText.textContent
    };
    
    // ایجاد محتوای متنی گزارش
    const reportText = `
        📋 گزارش تحلیل اوتیسم
        ======================
        تاریخ: ${report.تاریخ}
        فایل: ${report.فایل}
        
        🔬 نتایج تحلیل:
        پیش‌بینی نهایی: ${report.پیش‌بینی}
        اطمینان مدل: ${report.اطمینان}
        احتمال عادی بودن: ${report.احتمال_عادی}
        احتمال ابتلا به اوتیسم: ${report.احتمال_اوتیسم}
        
        📝 توضیحات:
        ${report.توضیحات}
        
        ⚠️ توجه: این گزارش یک ابزار پشتیبان تصمیم‌گیری است و جایگزین تشخیص متخصص پزشکی (پزشک اطفال، روانپزشک کودک) نیست.
    `;
    
    // دانلود فایل متنی
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `گزارش_اوتیسم_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    alert('گزارش با موفقیت دانلود شد.');
});

// راه‌اندازی اولیه
document.addEventListener('DOMContentLoaded', resetAll); 


// ==========================================
// **بخش DSM-5 که مجدداً اضافه شد**
// ==========================================
document.addEventListener('DOMContentLoaded', function() {
    console.log('✅ صفحه بارگذاری شد');
    
    // اگر فایل DSM5.js بارگذاری نشده، اضافه کن
    // این فرض می‌کند که شما یک فایل با نام 'dsm5.js' در همان دایرکتوری دارید.
    if (!document.querySelector('script[src="dsm5.js"]')) {
        const dsm5Script = document.createElement('script');
        dsm5Script.src = 'dsm5.js';
        dsm5Script.defer = true;
        document.head.appendChild(dsm5Script);
        console.log('📦 DSM5.js اضافه شد');
    }
});