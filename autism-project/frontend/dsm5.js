// frontend/dsm5.js - منطق بخش DSM-5 (نسخه نهایی و تأیید شده)
document.addEventListener('DOMContentLoaded', function() {
    // ============ متغیرهای 全局 (Global Variables) ============
    const criteria = {
        'A1': { checked: false, weight: 1.0, subs: [] },
        'A2': { checked: false, weight: 1.0, subs: [] },
        'A3': { checked: false, weight: 1.0, subs: [] },
        'B1': { checked: false, weight: 0.8, subs: [] },
        'B2': { checked: false, weight: 0.7, subs: [] },
        'B3': { checked: false, weight: 0.6, subs: [] },
        'B4': { checked: false, weight: 0.5, subs: [] }
    };
    
    // فرض می‌کنیم API تحلیل DSM-5 روی این آدرس است
    // توجه: اگر سرور Backend روی پورت 8000 فعال نباشد، این بخش خطا می‌دهد (اما مدیریت شده است)
    const DSM5_API_URL = 'http://localhost:8001/dsm5_predict'; 
    
    // ============ عناصر DOM ============
    const analyzeDSM5Btn = document.getElementById('analyzeDSM5Btn');
    const resetDSM5Btn = document.getElementById('resetDSM5Btn');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const criterionCheckboxes = document.querySelectorAll('.criterion-checkbox'); 
    
    const scoreAElement = document.getElementById('scoreA');
    const scoreBElement = document.getElementById('scoreB');
    const totalScoreElement = document.getElementById('totalScore');
    const dsm5ResultText = document.getElementById('dsm5ResultText');
    const dsm5Confidence = document.getElementById('dsm5Confidence');
    const dsm5Recommendations = document.getElementById('dsm5Recommendations');
    
    // ============ توابع ============
    
    // بروزرسانی امتیازات
    function updateScores() {
        let scoreA = 0;
        let scoreB = 0;
        let total = 0;
        
        // محاسبه امتیاز دامنه A (3/3)
        if (criteria['A1'].checked) scoreA++;
        if (criteria['A2'].checked) scoreA++;
        if (criteria['A3'].checked) scoreA++;
        
        // محاسبه امتیاز دامنه B (4/4)
        if (criteria['B1'].checked) scoreB++;
        if (criteria['B2'].checked) scoreB++;
        if (criteria['B3'].checked) scoreB++;
        if (criteria['B4'].checked) scoreB++;
        
        total = scoreA + scoreB;
        
        // بروزرسانی UI
        scoreAElement.textContent = `${scoreA}/3`;
        scoreBElement.textContent = `${scoreB}/4`;
        totalScoreElement.textContent = `${total}/7`;
        
        // تغییر رنگ بر اساس امتیاز
        updateScoreColors(scoreA, scoreB, total);
        
        return { scoreA, scoreB, total };
    }
    
    // تغییر رنگ امتیازات
    function updateScoreColors(scoreA, scoreB, total) {
        // دامنه A: 3/3 = قرمز
        scoreAElement.style.color = (scoreA === 3) ? '#dc3545' : (scoreA >= 1) ? '#ffc107' : '#4b6cb7';
        
        // دامنه B: 2/4 یا بیشتر = قرمز
        scoreBElement.style.color = (scoreB >= 2) ? '#dc3545' : (scoreB >= 1) ? '#ffc107' : '#4b6cb7';
        
        // مجموع (فقط برای نمایش کلی)
        // اصلاح شد: رنگ سفید لوکال‌هاست را در حالت عادی حفظ می‌کند
        totalScoreElement.style.color = (total >= 5) ? '#dc3545' : (total >= 3) ? '#ffc107' : 'white';
    }
    
    // تحلیل با هوش مصنوعی
    async function analyzeDSM5() {
        const scores = updateScores();
        
        if (scores.total === 0) {
            dsm5ResultText.textContent = 'لطفاً حداقل یک معیار را علامت بزنید.';
            dsm5ResultText.style.color = '#dc3545';
            dsm5ResultText.style.fontWeight = 'normal';
            dsm5Recommendations.innerHTML = '';
            return;
        }
        
        // نمایش لودر
        analyzeDSM5Btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال تحلیل...';
        analyzeDSM5Btn.disabled = true;
        
        try {
            // آماده‌سازی داده برای ارسال
            const data = {
                criteria: criteria,
                scores: scores,
                timestamp: Date.now()
            };
            
            // ارسال به API
            const response = await fetch(DSM5_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            
            // چک کردن وضعیت پاسخ (اگر 404 یا 500 باشد)
            if (!response.ok) {
                 throw new Error(`Server responded with status: ${response.status}`);
            }

            const result = await response.json();
            displayDSM5Result(result);
            
        } catch (error) {
            console.error('خطا در تحلیل DSM-5 (ارتباط با سرور - اجرای تحلیل محلی):', error);
            
            // تحلیل محلی به عنوان fallback
            const localResult = localDSM5Analysis(scores);
            displayDSM5Result(localResult);
            
        } finally {
            // بازگرداندن دکمه به حالت اول
            analyzeDSM5Btn.innerHTML = '<i class="fas fa-brain"></i> تحلیل DSM-5 با هوش مصنوعی';
            analyzeDSM5Btn.disabled = false;
        }
    }
    
    // تحلیل محلی (وقتی API در دسترس نیست)
    function localDSM5Analysis(scores) {
        // منطق ساده بر اساس DSM-5 (ASD)
        const hasDomainA = scores.scoreA === 3;  // باید 3 از 3 باشد
        const hasDomainB = scores.scoreB >= 2;  // باید حداقل 2 از 4 باشد
        
        let prediction = '';
        let confidence = 0;
        
        if (hasDomainA && hasDomainB) {
            prediction = 'تشخیص مثبت اوتیسم (ASD) بر اساس حداقل معیارهای DSM-5';
            confidence = Math.min(85 + (scores.total * 2), 98); 
        } else if (scores.scoreA >= 1 || scores.scoreB >= 1) {
            prediction = 'نشانه‌های جزئی مشاهده شد (نیاز به ارزیابی بیشتر)';
            confidence = Math.min(50 + (scores.total * 3), 85);
        } else {
            prediction = 'نشانه‌های ناکافی برای تشخیص ASD';
            confidence = 20;
        }
        
        return {
            success: true,
            prediction: prediction,
            confidence: confidence.toFixed(1),
            scores: scores,
            criteria: Object.keys(criteria).filter(key => criteria[key].checked),
            recommendations: generateRecommendations(scores, hasDomainA && hasDomainB),
            note: 'تحلیل محلی (API در دسترس نیست)'
        };
    }
    
    // تولید توصیه‌ها (بدون تغییر)
    function generateRecommendations(scores, isAutism) {
        const recommendations = [];
        
        if (isAutism) {
            recommendations.push('ارزیابی جامع و فوری توسط روانپزشک کودک یا تیم متخصص اوتیسم (ASD).');
            recommendations.push('شروع مداخلات زودهنگام و رفتار درمانی فشرده (مانند ABA) ضروری است.');
            recommendations.push('تهیه برنامه آموزشی فردی (IEP) با تمرکز بر مهارت‌های اجتماعی و ارتباطی.');
        } else if (scores.total >= 3) {
            recommendations.push('پیگیری با متخصص رشد کودک یا نورولوژیست برای ارزیابی عمیق‌تر.');
            recommendations.push('ارزیابی‌های تکمیلی برای رد سایر اختلالات رشدی یا ارتباطی.');
            recommendations.push('مشاهده رفتار کودک در محیط‌های مختلف (خانه، مدرسه، اجتماع) و ثبت جزئیات.');
        } else {
            recommendations.push('پیگیری رشد کودک در فواصل منظم و مشاهده ادامه‌دار رفتارهای اجتماعی.');
            recommendations.push('تشویق و تمرین برای توسعه مهارت‌های ارتباطی و تعاملی.');
            recommendations.push('در صورت بروز هرگونه نگرانی جدید در آینده، مجدداً ارزیابی شود.');
        }
        
        recommendations.push('مشورت با متخصص برای راهنمایی دقیق‌تر و متناسب با شرایط کودک توصیه می‌شود.');
        
        return recommendations;
    }
    
    // نمایش نتیجه (بدون تغییر)
    function displayDSM5Result(result) {
        dsm5ResultText.textContent = result.prediction;
        dsm5Confidence.innerHTML = `اطمینان: <span>${result.confidence}%</span>`;
        
        if (result.prediction.includes('تشخیص مثبت')) {
            dsm5ResultText.style.color = '#dc3545';
            dsm5ResultText.style.fontWeight = 'bold';
        } else if (result.prediction.includes('نشانه‌های جزئی')) {
            dsm5ResultText.style.color = '#ffc107';
             dsm5ResultText.style.fontWeight = 'normal';
        } else {
            dsm5ResultText.style.color = '#28a745';
             dsm5ResultText.style.fontWeight = 'normal';
        }
        
        displayRecommendations(result.recommendations);
        
        // اسکرول به بخش نتیجه
        document.querySelector('.ai-prediction').scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
        });
        
        // پرش به تب نتیجه‌گیری
        document.querySelector('.tab-btn.active').classList.remove('active');
        document.querySelector('.tab-content.active').classList.remove('active');
        document.querySelector('[data-tab="domainResult"]').classList.add('active');
        document.getElementById('domainResult').classList.add('active');
    }
    
    // نمایش توصیه‌ها (بدون تغییر)
    function displayRecommendations(recommendations) {
        let html = '<h4><i class="fas fa-lightbulb"></i> توصیه‌های تخصصی</h4><ul>';
        
        recommendations.forEach(rec => {
            html += `<li>${rec}</li>`;
        });
        
        html += '</ul>';
        
        dsm5Recommendations.innerHTML = html;
    }
    
    // ریست کردن فرم (بدون تغییر)
    function resetDSM5Form() {
        // ریست چک‌باکس‌ها
        criterionCheckboxes.forEach(cb => {
            cb.checked = false;
            criteria[cb.id].checked = false;
            criteria[cb.id].subs = []; 
        });
        
        // ریست UI
        updateScores();
        
        dsm5ResultText.textContent = 'پس از علامت‌گذاری معیارها و کلیک روی تحلیل، نتیجه نمایش داده می‌شود.';
        dsm5ResultText.style.color = '#333';
        dsm5ResultText.style.fontWeight = 'normal';
        dsm5Confidence.innerHTML = 'اطمینان: <span>--%</span>';
        dsm5Recommendations.innerHTML = '';
        
        // بازگشت به تب اول
        document.querySelector('.tab-btn.active').classList.remove('active');
        document.querySelector('.tab-content.active').classList.remove('active');
        
        document.querySelector('[data-tab="domainA"]').classList.add('active');
        document.getElementById('domainA').classList.add('active');
    }
    
    // ============ رویدادها ============
    
    // مدیریت تب‌ها
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            
            // غیرفعال کردن همه تب‌ها
            tabBtns.forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            // فعال کردن تب انتخاب شده
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
    
    // مدیریت چک‌باکس معیارهای اصلی (اکنون تنها نقطه تعامل)
    criterionCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const criterionId = this.id;
            criteria[criterionId].checked = this.checked;
            updateScores();
        });
    });
    
    // دکمه تحلیل
    analyzeDSM5Btn.addEventListener('click', analyzeDSM5);
    
    // دکمه ریست
    resetDSM5Btn.addEventListener('click', resetDSM5Form);
    
    // ============ مقداردهی اولیه ============
    updateScores();
    
    console.log('✅ بخش DSM-5 آماده است!');
});