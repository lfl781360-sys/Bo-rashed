const fs = require('fs');
const chalk = require('chalk');

module.exports = {
    botName: 'نيغن بوت',
    ownerName: 'نيغن بوراشد',
    ownerNumber: '967781818508', // الرقم المطلوب للربط
    prefix: '.',
    thumb: './negan.jpg', 
    elite: ['967781818508'], 
    mess: {
        success: 'تمت العملية بنجاح! ✅',
        admin: 'هذا الأمر خاص بالمشرفين فقط! ❌',
        botAdmin: 'يجب أن يكون البوت مشرفاً أولاً! ❌',
        owner: 'هذا الأمر خاص بالمالك فقط! ❌',
        group: 'هذا الأمر يعمل في المجموعات فقط! ❌',
        private: 'هذا الأمر يعمل في الدردشة الخاصة فقط! ❌',
        wait: 'جاري التنفيذ... انتظر قليلاً ⏳',
        notElite: 'عذراً، هذا الأمر متاح فقط لمستخدمي النخبة! 💎'
    }
};
