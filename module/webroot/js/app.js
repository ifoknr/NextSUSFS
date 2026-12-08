import { exec, toast } from './kernelsu.js'
import { icon } from './icons.js'
import { PAGES, LISTS } from './pages.js'

const DATA = '/data/adb/nextsusfs'
const CONFIG = `${DATA}/config.sh`
const MODULE = '/data/adb/modules/nextsusfs'
const BACKUP = '/sdcard/Download/NextSUSFS'

/* ---------- i18n (English + Arabic; English is the fallback) ---------- */
const STR = {
  en: {
    'nav.home': 'Home', 'nav.hiding': 'Hiding', 'nav.tools': 'Tools', 'nav.settings': 'Settings',
    'home.overview': 'Overview', 'home.device': 'Device',
    'home.kernel': 'Kernel', 'home.protection': 'Protection', 'home.lists': 'Your lists', 'home.tools': 'Tools',
    'home.viewall': 'View all', 'home.copy': 'Copy', 'home.copied': 'Device info copied', 'home.active': 'Kernel-level hiding is active',
    'home.statfeat': 'Kernel features', 'home.staton': 'Protections on', 'home.statpaths': 'Hidden paths',
    'k.susfs': 'SuSFS', 'k.active': 'Active', 'k.old': 'Old', 'k.none': 'None',
    'k.features': 'Features', 'k.caps': 'kernel capabilities',
    'k.selinux': 'SELinux', 'k.enforcing': 'Enforcing', 'k.permissive': 'Permissive',
    'k.avc': 'denial logs spoofed', 'k.avcoff': 'denial logs visible', 'k.secure': 'kernel secured',
    'k.boot': 'Boot', 'k.safe': 'Safe', 'k.safemode': 'Safe Mode', 'k.noloop': 'no boot loop', 'k.skipped': 'hiding skipped',
    'dev.patch': 'Security patch', 'dev.selinux': 'SELinux', 'dev.abi': 'ABI', 'dev.boot': 'Boot status',
    'ht.bootlog': 'Boot log', 'ht.bootlogd': 'What happened at the last boot',
    'ht.backup': 'Backup & restore', 'ht.backupd': 'Save or load your settings',
    'ht.trace': 'Trace check', 'ht.traced': 'Scan for leftover root traces',
    'ht.reboot': 'Reboot', 'ht.rebootd': 'Apply changes',
    'hub.hiding': 'Hiding', 'hub.manage': 'Manage',
    'tools.stack': 'NEXT stack', 'tools.hiding': 'Root hiding', 'tools.integrity': 'Play Integrity', 'tools.detectors': 'Detection apps', 'tools.conflict': 'Conflicting modules',
    'tools.native': 'Native checks for root, Zygisk and hooks', 'tools.trust': 'Key attestation, system integrity and runtime checks',
    'tools.kknd': '139 checks: mounts, SELinux, props, Zygisk and LSPosed', 'tools.detectorsnote': 'After changing a setting, reboot and run these to see what is still visible.',
    'tools.open': 'Open',
    'tools.nextwheel': 'Hides the Zygisk and root environment inside apps',
    'tools.nextzygisk': 'Standalone Zygisk that loads NextWheel',
    'tools.hma': 'Hides installed app names from other apps',
    'tools.alwaysstrong': 'Strong Play Integrity in one module (includes Play Integrity Fork)',
    'tools.alwaysstrongnote': "Use AlwaysStrong alone, or Play Integrity Fix with TEESimulator and Tricky Addon. Don't mix the two.",
    'tools.pif': 'Fixes Play Integrity verdicts, Google Wallet and RCS',
    'tools.tee': 'Simulates hardware-backed keys and key attestation',
    'tools.ta': 'WebUI to manage the TrickyStore target list',
    'tools.keyatt': 'Generates and verifies Android key and ID attestation',
    'tools.vdgoogle': 'Shows RCS, Google Wallet and Play Integrity attestations, on the device',
    'tools.integritycheck': 'Play Integrity API verdict — BASIC, DEVICE and STRONG',
    'tools.community': 'Community',
    'tools.group': 'Telegram group: updates and support for every NEXT tool',
    'tools.dev': 'Developer on GitHub',
    'tools.site': 'All NEXT tools in one place',
    'tools.help': 'Need help, or have an idea or a fix? Write in the group or contact me on GitHub.',
    'tools.other': 'Another module uses this ID',
    'tools.conflictsub': 'Another SuSFS driver — only one may run',
    'tools.untested': 'Incompatible / untested', 'tools.untestedsub': 'Incompatible or untested with NextSUSFS',
    'tools.untestednote': 'Not blocked: shown so you know what to disable if something misbehaves.',
    'tools.materialfiles': 'File manager with root access, to see what is really in a folder',
    'tools.checking': '…', 'tools.installed': 'Installed', 'tools.notinstalled': 'Not installed', 'tools.disabled': 'Disabled',
    'settings.language': 'Language', 'settings.system': 'System', 'settings.general': 'General',
    'settings.logs': 'Detailed logs', 'settings.logsd': 'Record every hidden path and spoofed value. Read them in Hiding → Logs.',
    'settings.reboot': 'Reboot device', 'settings.rebootd': 'Most changes apply at the next boot.',
    'settings.theme': 'Theme', 'settings.themesys': 'System', 'settings.dark': 'Dark', 'settings.light': 'Light',
    'settings.about': 'About', 'settings.version': 'Version', 'settings.developer': 'Developer', 'settings.credits': 'Based on', 'settings.license': 'License', 'settings.risk': 'Personal project, use at your own risk.',
    'mode.working': 'Working', 'mode.nokernel': 'No SuSFS in kernel', 'mode.old': 'Old SuSFS version', 'mode.unknown': 'Unable to determine',
    'desc.nokernel': 'This kernel has no SuSFS patches, so NextSUSFS cannot hide anything. Flash a SuSFS-patched kernel.',
    'desc.old': 'Your kernel has an old SuSFS (v1). v2 is recommended for effective hiding.',
    'desc.reboot': 'NextSUSFS is installed. Reboot to start hiding.',
    'desc.working': '%s of 9 kernel features enabled',
    'dev.android': 'Android', 'dev.model': 'Model', 'dev.kernel': 'Kernel', 'dev.susfs': 'SuSFS', 'dev.arch': 'Architecture', 'dev.rom': 'ROM',
    'rom.custom': 'Custom ROM', 'rom.stock': 'Stock ROM', 'new': 'New',
    'sug.title': 'Suggestions for %s', 'sug.desc': 'Optional settings that suit your ROM. Pick what you want; nothing changes until you apply.',
    'sug.apply': 'Turn on selected (%s)', 'sug.later': 'Later', 'sug.applied': 'Turned on. Reboot to apply.',
    'count.on': '%a of %b on', 'on': 'On', 'off': 'Off',
    'pending.title': 'Saved. Reboot to apply.', 'pending.reboot': 'Reboot',
    'dlg.cancel': 'Cancel', 'dlg.ok': 'OK',
    'page.features': 'Kernel features', 'page.featuresd': 'What your kernel\'s SuSFS can do',
    'page.featuresnote': 'These come from the kernel and cannot be switched here. A feature that is off was not built into your kernel.',
    'page.lists': 'Your lists', 'page.listsd': 'Add your own paths to hide',
    'page.scan': 'Trace check', 'page.scand': 'Which root traces are covered',
    'scan.note': 'Properties are read live. File redirects target apps only, so they are shown as covered when their option is on, not read back here.',
    'scan.run': 'Re-check', 'scan.fix': 'Fix', 'scan.hidden': 'Covered', 'scan.exposed': 'Exposed', 'scan.clean': 'Clean', 'scan.cant': 'Kernel-level', 'scan.coveredn': '%a/%b covered',
    'page.listsnote': 'One entry per line; paths start with /. Lines starting with # are comments.',
    'page.logs': 'Logs', 'page.logsd': 'What happened at the last boot',
    'page.backup': 'Backup & reset', 'page.backupd': 'Save, restore or reset your settings',
    'f.sus_path': 'Hide paths', 'f.sus_mount': 'Hide mounts', 'f.sus_map': 'Hide maps', 'f.sus_kstat': 'Spoof file stats', 'f.spoof_uname': 'Spoof uname',
    'f.open_redirect': 'Open redirect', 'f.try_umount': 'Unmount traces', 'f.hide_symbols': 'Hide KSU symbols',
    'f.spoof_cmdline': 'Spoof cmdline', 'f.enable_log': 'Kernel log',
    'text.save': 'Save', 'text.invalid': 'Invalid value',
    'list.save': 'Save', 'list.saved': 'List saved. Reboot to apply.', 'list.bad': 'Line %s must start with /', 'list.badredirect': 'Line %s must be: path  new-path  scope (0-4)',
    'list.count': '%s paths', 'list.countpkg': '%s apps', 'list.countname': '%s names',
    'list.badpkg': 'Line %s must be a package name, like com.example.app', 'list.badname': 'Line %s must be a name or pattern, without /',
    'list.applied': 'Saved and applied.',
    'list.confirmdel': 'Delete these folders?', 'list.confirmdeld': 'From now on, the Android/data, media and obb folders of every package in this list are deleted with everything in them. This cannot be undone.',
    'logs.actions': 'Hidden paths & spoofed values', 'logs.stages': 'Boot stages', 'logs.empty': 'Empty',
    'logs.off': 'Detailed logs are off, so only boot stages are recorded. Turn them on in Settings.',
    'logs.copy': 'Copy', 'logs.clear': 'Clear', 'logs.copied': 'Copied', 'logs.cleared': 'Cleared',
    'backup.export': 'Back up settings', 'backup.exportd': 'Copies your settings and lists to Download/NextSUSFS.',
    'backup.import': 'Restore backup', 'backup.importd': 'Loads settings and lists from Download/NextSUSFS.',
    'backup.reset': 'Reset to defaults', 'backup.resetd': 'Puts every switch back to its default. Your lists are kept.',
    'backup.warn': 'The backup folder is hidden from apps from the next boot (Paths & files → Hide the backup folder). Delete it when you no longer need it.',
    'backup.none': 'No backup found', 'backup.last': 'Last backup: %s',
    'backup.done': 'Backed up', 'backup.restored': 'Restored. Reboot to apply.', 'backup.resetdone': 'Defaults restored. Reboot to apply.',
    'backup.confirmreset': 'Reset all switches?', 'backup.confirmresetd': 'Every hiding switch goes back to its default.',
    'backup.confirmimport': 'Restore backup?', 'backup.confirmimportd': 'Your current settings and lists will be replaced.',
    'reboot.confirm': 'Reboot now?', 'reboot.confirmd': 'The device restarts and your changes take effect.',
    'safe.title': 'Safe Mode',
    'safe.desc': 'The last boots did not finish, so this boot NextSUSFS skipped all hiding in case it caused the loop. Your settings are saved. Turn off a recent change you suspect, then reboot to try again.',
    'safe.reboot': 'Reboot and retry',
    'props.restore': 'Restore real values now',
    'props.restored': 'Real values restored.',
    'props.restoredesc': 'Puts the spoofed properties back to their real values immediately, without a reboot.',
  },
  ar: {
    'nav.home': 'الرئيسية', 'nav.hiding': 'الإخفاء', 'nav.tools': 'الأدوات', 'nav.settings': 'الإعدادات',
    'home.overview': 'نظرة عامة', 'home.device': 'الجهاز',
    'home.kernel': 'النواة', 'home.protection': 'الحماية', 'home.lists': 'قوائمك', 'home.tools': 'الأدوات',
    'home.viewall': 'عرض الكل', 'home.copy': 'نسخ', 'home.copied': 'تم نسخ معلومات الجهاز', 'home.active': 'الإخفاء على مستوى النواة يعمل',
    'home.statfeat': 'ميزات النواة', 'home.staton': 'حماية مفعّلة', 'home.statpaths': 'مسارات مخفية',
    'k.susfs': 'SuSFS', 'k.active': 'يعمل', 'k.old': 'قديم', 'k.none': 'غير موجود',
    'k.features': 'الميزات', 'k.caps': 'قدرات النواة',
    'k.selinux': 'SELinux', 'k.enforcing': 'Enforcing', 'k.permissive': 'Permissive',
    'k.avc': 'سجلات الرفض مزيّفة', 'k.avcoff': 'سجلات الرفض ظاهرة', 'k.secure': 'النواة محمية',
    'k.boot': 'الإقلاع', 'k.safe': 'آمن', 'k.safemode': 'الوضع الآمن', 'k.noloop': 'بدون حلقة إقلاع', 'k.skipped': 'تم تجاوز الإخفاء',
    'dev.patch': 'تحديث الأمان', 'dev.selinux': 'SELinux', 'dev.abi': 'المعمارية', 'dev.boot': 'حالة الإقلاع',
    'ht.bootlog': 'سجل الإقلاع', 'ht.bootlogd': 'وش صار في آخر إقلاع',
    'ht.backup': 'النسخ والاستعادة', 'ht.backupd': 'احفظ إعداداتك أو استرجعها',
    'ht.trace': 'فحص الآثار', 'ht.traced': 'ابحث عن آثار روت متبقية',
    'ht.reboot': 'إعادة تشغيل', 'ht.rebootd': 'تطبيق التغييرات',
    'hub.hiding': 'الإخفاء', 'hub.manage': 'الإدارة',
    'tools.stack': 'منظومة NEXT', 'tools.hiding': 'إخفاء الروت', 'tools.integrity': 'نزاهة Play', 'tools.detectors': 'تطبيقات الفحص', 'tools.conflict': 'وحدات متعارضة',
    'tools.native': 'فحوصات أصلية (Native) للروت و Zygisk والهوكات', 'tools.trust': 'إثبات المفاتيح وسلامة النظام وبيئة التشغيل',
    'tools.kknd': '139 فحص: التركيبات و SELinux والخصائص و Zygisk و LSPosed', 'tools.detectorsnote': 'بعد ما تغيّر إعداد، أعد التشغيل وشغّل هذي التطبيقات تشوف وش باقي ظاهر.',
    'tools.open': 'فتح',
    'tools.nextwheel': 'يخفي بيئة Zygisk والروت داخل التطبيقات',
    'tools.nextzygisk': 'Zygisk مستقل يحمّل NextWheel',
    'tools.hma': 'يخفي أسماء التطبيقات المثبّتة عن التطبيقات الأخرى',
    'tools.alwaysstrong': 'نزاهة Play القوية في وحدة واحدة، وتشمل Play Integrity Fork',
    'tools.alwaysstrongnote': 'استخدم AlwaysStrong لحاله، أو Play Integrity Fix مع TEESimulator و Tricky Addon. لا تجمع بين الطريقتين.',
    'tools.pif': 'يصلح نتائج Play Integrity و Google Wallet و RCS',
    'tools.tee': 'يحاكي مفاتيح العتاد وإثبات المفاتيح',
    'tools.ta': 'واجهة لإدارة قائمة التطبيقات في TrickyStore',
    'tools.keyatt': 'ينشئ ويتحقق من إثبات المفاتيح والهوية في أندرويد',
    'tools.vdgoogle': 'يعرض حالة RCS و Google Wallet وطلبات Play Integrity من الجهاز نفسه',
    'tools.integritycheck': 'نتيجة Play Integrity API — ‏BASIC و DEVICE و STRONG',
    'tools.community': 'المجتمع',
    'tools.group': 'قروب تليقرام: تحديثات ودعم لكل أدوات NEXT',
    'tools.dev': 'المطوّر على GitHub',
    'tools.site': 'كل أدوات NEXT في مكان واحد',
    'tools.help': 'تحتاج مساعدة، أو عندك فكرة أو تعديل؟ اكتب في القروب أو تواصل معي على GitHub.',
    'tools.other': 'وحدة أخرى تستخدم نفس المعرّف',
    'tools.conflictsub': 'مشغّل SuSFS آخر — واحد فقط يعمل',
    'tools.untested': 'غير متوافقة / لم تُختبر', 'tools.untestedsub': 'غير متوافقة أو لم تُختبر مع NextSUSFS',
    'tools.untestednote': 'غير ممنوعة: تظهر عشان تعرف وش تعطّل لو صار خلل.',
    'tools.materialfiles': 'مدير ملفات بصلاحية الروت، يوريك وش الموجود فعلاً في المجلد',
    'tools.checking': '…', 'tools.installed': 'مثبّت', 'tools.notinstalled': 'غير مثبّت', 'tools.disabled': 'معطّل',
    'settings.language': 'اللغة', 'settings.system': 'لغة الجهاز', 'settings.general': 'عام',
    'settings.theme': 'الثيم', 'settings.themesys': 'النظام', 'settings.dark': 'داكن', 'settings.light': 'فاتح',
    'settings.logs': 'سجلات مفصّلة', 'settings.logsd': 'يسجّل كل مسار مخفي وكل قيمة مزيّفة. تقرأها من الإخفاء ← السجلات.',
    'settings.reboot': 'إعادة تشغيل الجهاز', 'settings.rebootd': 'أغلب التعديلات تتطبّق مع الإقلاع الجاي.',
    'settings.about': 'حول', 'settings.version': 'الإصدار', 'settings.developer': 'المطوّر', 'settings.credits': 'مبني على', 'settings.license': 'الرخصة', 'settings.risk': 'مشروع شخصي، استخدمه على مسؤوليتك.',
    'mode.working': 'يعمل', 'mode.nokernel': 'لا يوجد SuSFS في النواة', 'mode.old': 'إصدار SuSFS قديم', 'mode.unknown': 'تعذّر تحديد الحالة',
    'desc.nokernel': 'نواتك ما فيها باتشات SuSFS، فما يقدر NextSUSFS يخفي شيئًا. ركّب نواة مرقّعة بـSuSFS.',
    'desc.old': 'نواتك فيها SuSFS قديم (v1). يُنصح بـv2 للإخفاء الفعّال.',
    'desc.reboot': 'تم تثبيت NextSUSFS. أعد التشغيل ليبدأ الإخفاء.',
    'desc.working': '%s من 9 ميزات نواة مفعّلة',
    'dev.android': 'أندرويد', 'dev.model': 'الطراز', 'dev.kernel': 'النواة', 'dev.susfs': 'SuSFS', 'dev.arch': 'المعمارية', 'dev.rom': 'الروم',
    'rom.custom': 'روم مخصص', 'rom.stock': 'روم رسمي', 'new': 'جديد',
    'sug.title': 'مقترحات لروم %s', 'sug.desc': 'إعدادات اختيارية تناسب رومك. اختر اللي تبغاه، وما يتغيّر شي إلا إذا ضغطت تفعيل.',
    'sug.apply': 'تفعيل المختار (%s)', 'sug.later': 'لاحقاً', 'sug.applied': 'تم التفعيل. أعد التشغيل للتطبيق.',
    'count.on': '%a من %b مفعّل', 'on': 'مفعّل', 'off': 'مطفي',
    'pending.title': 'تم الحفظ. أعد التشغيل للتطبيق.', 'pending.reboot': 'إعادة تشغيل',
    'dlg.cancel': 'إلغاء', 'dlg.ok': 'موافق',
    'page.features': 'ميزات النواة', 'page.featuresd': 'وش يقدر يسوي SuSFS في نواتك',
    'page.featuresnote': 'هذي تجي من النواة وما تنغيّر من هنا. الميزة المطفية معناها إنها ما انبنت في نواتك.',
    'page.lists': 'قوائمك', 'page.listsd': 'أضف مساراتك الخاصة للإخفاء',
    'page.scan': 'فحص الآثار', 'page.scand': 'وش الآثار المغطّاة',
    'scan.note': 'الخصائص تُقرأ مباشرة. تحويلات الملفات للتطبيقات فقط، فتُعرض «مغطّى» إذا خيارها مفعّل، ما تُقرأ من هنا.',
    'scan.run': 'إعادة الفحص', 'scan.fix': 'إصلاح', 'scan.hidden': 'مغطّى', 'scan.exposed': 'ظاهر', 'scan.clean': 'نظيف', 'scan.cant': 'مستوى النواة', 'scan.coveredn': '%a/%b مغطّى',
    'page.listsnote': 'عنصر واحد في كل سطر؛ المسار يبدأ بـ/. السطر اللي يبدأ بـ# ملاحظة.',
    'page.logs': 'السجلات', 'page.logsd': 'وش صار في آخر إقلاع',
    'page.backup': 'النسخ والاستعادة', 'page.backupd': 'احفظ إعداداتك أو استرجعها أو صفّرها',
    'f.sus_path': 'إخفاء المسارات', 'f.sus_mount': 'إخفاء التركيبات', 'f.sus_map': 'إخفاء الخرائط', 'f.sus_kstat': 'تزييف بيانات الملفات', 'f.spoof_uname': 'تزييف uname',
    'f.open_redirect': 'تحويل فتح الملفات', 'f.try_umount': 'فك تركيب الآثار', 'f.hide_symbols': 'إخفاء رموز KSU',
    'f.spoof_cmdline': 'تزييف cmdline', 'f.enable_log': 'سجل النواة',
    'text.save': 'حفظ', 'text.invalid': 'قيمة غير صحيحة',
    'list.save': 'حفظ', 'list.saved': 'تم حفظ القائمة. أعد التشغيل للتطبيق.', 'list.bad': 'السطر %s لازم يبدأ بـ/', 'list.badredirect': 'السطر %s لازم يكون: مسار  مسار-بديل  نطاق (0-4)',
    'list.count': '%s مسار', 'list.countpkg': '%s تطبيق', 'list.countname': '%s اسم',
    'list.badpkg': 'السطر %s لازم يكون اسم حزمة، مثل com.example.app', 'list.badname': 'السطر %s لازم يكون اسم أو نمط، بدون /',
    'list.applied': 'تم الحفظ والتطبيق.',
    'list.confirmdel': 'تحذف هالمجلدات؟', 'list.confirmdeld': 'من الحين، مجلدات Android/data و media و obb لكل حزمة في القائمة تنحذف مع كل اللي فيها. ما يمديك ترجعها.',
    'logs.actions': 'المسارات المخفية والقيم المزيّفة', 'logs.stages': 'مراحل الإقلاع', 'logs.empty': 'فاضي',
    'logs.off': 'السجلات المفصّلة مطفية، فينسجل بس مراحل الإقلاع. فعّلها من الإعدادات.',
    'logs.copy': 'نسخ', 'logs.clear': 'مسح', 'logs.copied': 'تم النسخ', 'logs.cleared': 'تم المسح',
    'backup.export': 'نسخ الإعدادات', 'backup.exportd': 'ينسخ إعداداتك وقوائمك إلى Download/NextSUSFS.',
    'backup.import': 'استعادة النسخة', 'backup.importd': 'يرجّع الإعدادات والقوائم من Download/NextSUSFS.',
    'backup.reset': 'إرجاع الافتراضي', 'backup.resetd': 'يرجّع كل المفاتيح لوضعها الافتراضي. قوائمك تبقى.',
    'backup.warn': 'مجلد النسخة ينخفي عن التطبيقات من الإقلاع الجاي (المسارات والملفات ← إخفاء مجلد النسخة الاحتياطية). احذفه إذا ما عاد تحتاجه.',
    'backup.none': 'ما فيه نسخة', 'backup.last': 'آخر نسخة: %s',
    'backup.done': 'تم النسخ', 'backup.restored': 'تمت الاستعادة. أعد التشغيل للتطبيق.', 'backup.resetdone': 'رجع الافتراضي. أعد التشغيل للتطبيق.',
    'backup.confirmreset': 'ترجّع كل المفاتيح؟', 'backup.confirmresetd': 'كل مفاتيح الإخفاء ترجع لوضعها الافتراضي.',
    'backup.confirmimport': 'تسترجع النسخة؟', 'backup.confirmimportd': 'إعداداتك وقوائمك الحالية بتنستبدل.',
    'reboot.confirm': 'تعيد التشغيل الحين؟', 'reboot.confirmd': 'الجهاز يعيد التشغيل وتتطبّق تعديلاتك.',
    'safe.title': 'الوضع الآمن',
    'safe.desc': 'الإقلاعات الأخيرة ما كمّلت، فهالإقلاع NextSUSFS تجاوز كل الإخفاء تحسّباً إنه هو السبب. إعداداتك محفوظة. أطفِ تعديلاً أخيراً تشكّ فيه، ثم أعد التشغيل للمحاولة.',
    'safe.reboot': 'إعادة التشغيل والمحاولة',
    'props.restore': 'استرجاع القيم الحقيقية الآن',
    'props.restored': 'تم استرجاع القيم الحقيقية.',
    'props.restoredesc': 'يرجّع خصائص النظام المزيّفة لقيمها الحقيقية فوراً بدون إعادة تشغيل.',
  },
}
const THEME_KEY = '/NextSUSFS/theme'
let themePref = 'system'
try { themePref = localStorage.getItem(THEME_KEY) || 'system' } catch (e) {}
const systemDark = () => !window.matchMedia || window.matchMedia('(prefers-color-scheme: dark)').matches
// Dark is the default :root; light is applied with data-theme="light". "system" follows the OS.
function applyTheme(pref) {
  const dark = pref === 'dark' || (pref === 'system' && systemDark())
  if (dark) document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', 'light')
}
applyTheme(themePref)
try {
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (themePref === 'system') applyTheme('system')
  })
} catch (e) {}

const LANG_KEY = '/NextSUSFS/language'
let langPref = 'system'
try { langPref = localStorage.getItem(LANG_KEY) || 'system' } catch (e) {}
let lang = langPref === 'system' ? (navigator.language || 'en').slice(0, 2) : langPref
if (!STR[lang]) lang = 'en'
const t = (k) => (STR[lang][k] ?? STR.en[k] ?? k)
const L = (o) => (o[lang] ?? o.en)
if (lang === 'ar') { document.documentElement.setAttribute('dir', 'rtl'); document.documentElement.lang = 'ar' }

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')) })
}

/* ---------- helpers ---------- */
const STATUS = {
  ok: '<svg viewBox="0 0 24 24" stroke="#34d399"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9"/></svg>',
  warn: '<svg viewBox="0 0 24 24" stroke="#f3a93a"><path d="M12 3l9 16H3zM12 10v4M12 17v.5"/></svg>',
  err: '<svg viewBox="0 0 24 24" stroke="#f05252"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
}
const RING = { ok: 'var(--green)', warn: 'var(--amber)', err: 'var(--red)' }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const $ = (id) => document.getElementById(id)
async function out(cmd) { const r = await exec(cmd); return r.errno === 0 ? r.stdout.trim() : '' }
async function exists(path) { return (await exec(`test -e "${path}"`)).errno === 0 }
// UTF-8 safe base64, so file contents never pass through shell quoting
const b64 = (s) => btoa(unescape(encodeURIComponent(s)))
// Strip zero-width and bidirectional marks (U+200B-200F, U+202A-202E, U+2066-2069, BOM)
// that an Arabic/RTL keyboard can slip in before a path, then trim. String.trim() leaves
// these format characters, so without this a line that looks like "/path" fails the "/"
// check and would be written with a stray byte the kernel cannot match.
const cleanLine = (s) => s.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim()
// A redirect line is "<path> <new path> <scope 0-4>"; 'pkg' lists take a package name,
// 'name' lists a file/folder name or shell pattern (no /); other lists one path per line
const PKG_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/
const listLineOk = (kind, s) => {
  if (kind === 'redirect') return /^\/\S+\s+\/\S+\s+[0-4]$/.test(s)
  if (kind === 'pkg') return PKG_RE.test(s)
  if (kind === 'name') return /^[^/\u0000-\u001f\u007f]+$/.test(s)
  return s.startsWith('/')
}
const BAD_KEY = { redirect: 'list.badredirect', pkg: 'list.badpkg', name: 'list.badname' }
// Line counts read "3 paths", "3 apps" or "3 names" depending on the list
const countText = (l, n) => t(l.kind === 'pkg' ? 'list.countpkg' : l.kind === 'name' ? 'list.countname' : 'list.count').replace('%s', n)
// Lists of paths the module hides; the package and name lists are settings, not hidden paths
const isPathList = (l) => l.kind !== 'pkg' && l.kind !== 'name'

/* ---------- config ---------- */
let cfg = {}
async function loadConfig() {
  cfg = {}
  const raw = await out(`cat ${CONFIG}`)
  raw.split('\n').forEach((line) => {
    const i = line.indexOf('=')
    if (i > 0 && !line.startsWith('#')) cfg[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^'(.*)'$/, '$1')
  })
}
// value is either 0/1 or a string already checked against the item's pattern (no quotes, |, $, `)
async function setConfig(key, value, quoted) {
  const v = quoted ? `'${value}'` : value
  const r = await exec(`f=${CONFIG}; if grep -q '^${key}=' "$f"; then sed -i "s|^${key}=.*|${key}=${v}|" "$f"; else echo "${key}=${v}" >> "$f"; fi`)
  if (r.errno === 0) { cfg[key] = String(value); markPending() }
  return r.errno === 0
}
const isOn = (key) => cfg[key] === '1'
// Custom-ROM-only pages stay hidden on a stock ROM (their settings are kept but never applied)
const visiblePages = () => PAGES.filter((p) => !p.onlyCustom || rom.type === 'custom')
const toggles = (page) => page.items.filter((i) => !i.type)

/* ---------- pending reboot ---------- */
function markPending() {
  try { sessionStorage.setItem('/NextSUSFS/pending', '1') } catch (e) {}
  $('pending').classList.add('show')
}
function restorePending() {
  try { if (sessionStorage.getItem('/NextSUSFS/pending') === '1') $('pending').classList.add('show') } catch (e) {}
}
async function confirmBox(title, desc) {
  $('dlg_t').textContent = title
  $('dlg_d').textContent = desc
  $('dlg').classList.add('show')
  return new Promise((resolve) => {
    const done = (v) => { $('dlg').classList.remove('show'); $('dlg_yes').onclick = $('dlg_no').onclick = null; resolve(v) }
    $('dlg_yes').onclick = () => done(true)
    $('dlg_no').onclick = () => done(false)
  })
}
async function reboot() {
  if (await confirmBox(t('reboot.confirm'), t('reboot.confirmd'))) exec('/system/bin/svc power reboot || /system/bin/reboot')
}

/* ---------- home ---------- */
/* SuSFS features the kernel can report. `cfg` are the tokens `susfs show enabled_features`
   prints: newer kernels use the full CONFIG_KSU_SUSFS_* name (loadKernel() strips the prefix
   and upper-cases, so only the suffix is matched), older/stub output uses the short name — both
   forms are listed so either matches. */
const FEATURES = [
  { key: 'sus_path', cfg: ['SUS_PATH'] },
  { key: 'sus_mount', cfg: ['SUS_MOUNT'] },
  { key: 'sus_map', cfg: ['SUS_MAP'] },
  { key: 'sus_kstat', cfg: ['SUS_KSTAT'] },
  { key: 'spoof_uname', cfg: ['SPOOF_UNAME'] },
  { key: 'open_redirect', cfg: ['OPEN_REDIRECT'] },
  { key: 'try_umount', cfg: ['TRY_UMOUNT'] },
  { key: 'hide_symbols', cfg: ['HIDE_KSU_SUSFS_SYMBOLS', 'HIDE_SYMBOLS'] },
  { key: 'spoof_cmdline', cfg: ['SPOOF_CMDLINE_OR_BOOTCONFIG', 'SPOOF_CMDLINE'] },
  { key: 'enable_log', cfg: ['ENABLE_LOG'] },
]
const featOn = (f) => f.cfg.some((c) => kernel.enabled.has(c))
const featCount = () => FEATURES.filter(featOn).length
let kernel = { version: '', enabled: new Set(), state: 'unknown' }
// Written by post-fs-data from the real props, before NextSUSFS hides the ROM's traces
let rom = { type: '', name: '' }
const ROM_NAMES = {
  lineage: 'LineageOS', crdroid: 'crDroid', evolution: 'Evolution X', pixelos: 'PixelOS', axion: 'AxionOS',
  infinity: 'Infinity X', rising: 'RisingOS', derpfest: 'DerpFest', graphene: 'GrapheneOS', calyx: 'CalyxOS',
  matrixx: 'Project Matrixx', aospa: 'Paranoid Android', yaap: 'YAAP', bliss: 'Bliss OS', havoc: 'Havoc-OS',
  alphadroid: 'AlphaDroid', lmodroid: 'LMODroid', mistos: 'MistOS', lunaris: 'LunarisAOSP', halcyon: 'Halcyon',
  lumine: 'Lumine', clover: 'Clover',
}
const romLabel = () => rom.type === 'custom'
  ? t('rom.custom') + (rom.name ? ` · ${ROM_NAMES[rom.name] || rom.name}` : '')
  : rom.type === 'stock' ? t('rom.stock') : ''
// Short ROM name for the hero chip and device row (just "LineageOS", not "Custom ROM · LineageOS")
const romShort = () => rom.type === 'custom'
  ? (rom.name ? (ROM_NAMES[rom.name] || rom.name) : t('rom.custom'))
  : rom.type === 'stock' ? t('rom.stock') : ''

async function loadKernel() {
  kernel.state = await out(`cat ${DATA}/kernel_state`) || 'unknown'
  kernel.version = await out('susfs show version')
  const raw = await out('susfs show enabled_features')
  kernel.enabled = new Set(raw.split('\n').map((s) => s.trim().replace(/^CONFIG_KSU_SUSFS_/, '').toUpperCase()).filter(Boolean))
  rom = { type: '', name: '' }
  ;(await out(`cat ${DATA}/rom_type`)).split('\n').forEach((line) => {
    const [k, v = ''] = line.split('=')
    if (k === 'type' || k === 'name') rom[k] = v.trim()
  })
}

// a KERNEL status card: icon + label on top, big value (optional status dot), sub caption
function statCard(ic, label, valueHtml, sub, dotCls) {
  return `<div class="scard"><div class="scard_top">${icon(ic)}<span>${esc(label)}</span></div>` +
    `<div class="scard_val">${dotCls ? `<span class="dot ${dotCls}"></span>` : ''}${valueHtml}</div>` +
    `<div class="scard_sub">${esc(sub)}</div></div>`
}
// a PROTECTION category card: links to its hiding page, shows on/total
function catCard(href, ic, label, on, total) {
  return `<a class="scard cat" href="${href}"><div class="scard_top">${icon(ic)}<span>${esc(label)}</span></div>` +
    `<div class="scard_val">${on}<span class="tot">/${total}</span></div>` +
    `<div class="scard_sub">${esc(t('on'))}</div></a>`
}
// a TOOLS card: icon tile, title, subtitle. href makes it a link; id makes it clickable in JS
function toolCard(ic, title, sub, { href, id, cls } = {}) {
  const inner = `<div class="tcard_ic">${icon(ic)}</div><div class="tcard_t">${esc(title)}</div><div class="tcard_d">${esc(sub)}</div>`
  if (href) return `<a class="tcard ${cls || ''}" href="${href}">${inner}</a>`
  return `<button type="button" class="tcard ${cls || ''}" id="${id}">${inner}</button>`
}
// icon for each custom-list file on the Home "Your lists" card
const LIST_ICON = {
  'custom_sus_path.txt': 'paths', 'custom_sus_path_loop.txt': 'paths', 'custom_sus_map.txt': 'eye',
  'custom_kernel_umount.txt': 'kernel', 'custom_open_redirect.txt': 'next', 'custom_sus_kstat.txt': 'info',
  'custom_sus_path_uid_filter.txt': 'eye', 'hide_non_standard_sdcard_paths_exceptions.txt': 'paths',
  'hide_data_local_tmp_exceptions.txt': 'paths', 'remove_sus_dir_sdcard_android_data_media_obb.txt': 'trash',
}

async function renderHome() {
  const { state, version, enabled } = kernel
  let cls, title, desc = ''
  if (state === 'no_kernel' || (!version && state !== 'ok')) { cls = 'err'; title = t('mode.nokernel'); desc = t('desc.nokernel') }
  else if (state === 'old' || version.startsWith('v1')) { cls = 'warn'; title = t('mode.old'); desc = t('desc.old') }
  else if (version.startsWith('v2')) { cls = 'ok'; title = t('mode.working'); desc = t('home.active') }
  else { cls = 'warn'; title = t('mode.unknown'); desc = t('desc.reboot') }

  // read device props, SuSFS variant, SELinux mode and every custom list in one pass
  const [man, model, rel, sdk, arch, kver, patch, variant, selinux, safeMode, ...listCounts] = await Promise.all([
    out('getprop ro.product.manufacturer'), out('getprop ro.product.model'), out('getprop ro.build.version.release'),
    out('getprop ro.build.version.sdk'), out('getprop ro.product.cpu.abi'), out('uname -r'),
    out('getprop ro.build.version.security_patch'), out('susfs show variant'), out('getenforce'),
    exists(`${DATA}/safe_mode`),
    ...LISTS.map((l) => out(`cat ${DATA}/${l.file} 2>/dev/null`).then((c) =>
      c.split('\n').filter((s) => s.trim() && !s.trim().startsWith('#')).length)),
  ])
  const enforcing = /enforc/i.test(selinux)
  const hiddenPaths = listCounts.reduce((a, b, i) => a + (isPathList(LISTS[i]) ? b : 0), 0)
  const protPages = visiblePages().filter((p) => p.id !== 'display')
  const protectionsOn = protPages.reduce((s, p) => s + toggles(p).filter((i) => isOn(i.key)).length, 0)

  // hero: ring, title, subtitle, chips and the right-hand stat trio
  $('hero').className = 'hero ' + cls
  $('hero_ic').innerHTML = STATUS[cls]
  $('hero_ring').style.setProperty('--ring', RING[cls])
  $('hero_ring').style.setProperty('--deg', (cls === 'ok' ? 280 : cls === 'warn' ? 170 : 90) + 'deg')
  $('hero_title').textContent = title
  $('hero_sub').textContent = desc
  $('hero_chips').innerHTML =
    (version ? `<span class="chip v">SuSFS ${esc(version)}</span>` : '') +
    (variant ? `<span class="chip">${esc(variant)}</span>` : '') +
    (rom.type ? `<span class="chip rom ${rom.type === 'custom' ? 'custom' : 'stock'}">${esc(romShort())}</span>` : '')
  $('hero_stats').innerHTML = [
    [`${featCount()}/${FEATURES.length}`, t('home.statfeat')],
    [String(protectionsOn), t('home.staton')],
    [String(hiddenPaths), t('home.statpaths')],
  ].map(([n, l]) => `<div class="hstat"><div class="hstat_n">${esc(n)}</div><div class="hstat_l">${esc(l)}</div></div>`).join('')

  renderSuggestions()

  // banner only for problems, never for a user choice
  const banner = $('banner')
  if (cls !== 'ok') {
    banner.className = 'alert show ' + cls
    $('banner_ic').innerHTML = STATUS[cls]
    $('banner_t').textContent = title
    $('banner_d').textContent = desc
  } else banner.className = 'alert'

  // KERNEL: SuSFS state, feature count, SELinux mode, boot-loop state
  const susfsState = version.startsWith('v2') ? ['active', 'on'] : version.startsWith('v1') ? ['old', 'warn'] : ['none', 'off']
  $('kernel_cards').innerHTML =
    statCard('ksu', t('k.susfs'), t('k.' + susfsState[0]),
      version ? version + (variant ? ` · ${variant}` : '') : '—', susfsState[1]) +
    statCard('features', t('k.features'), `${featCount()}<span class="tot"> / ${FEATURES.length}</span>`, t('k.caps')) +
    statCard('kernel', t('k.selinux'), t(enforcing ? 'k.enforcing' : 'k.permissive'),
      t(isOn('config_enable_avc_log_spoofing') ? 'k.avc' : 'k.avcoff'), enforcing ? 'on' : 'warn') +
    statCard('power', t('k.boot'), t(safeMode ? 'k.safemode' : 'k.safe'),
      t(safeMode ? 'k.skipped' : 'k.noloop'), safeMode ? 'warn' : 'on')

  // PROTECTION: one card per visible hiding page (not the Display extras page)
  $('protection_cards').innerHTML = protPages.map((p) => {
    const tg = toggles(p)
    return catCard(`#hiding/${p.id}`, p.icon, L(p.t), tg.filter((i) => isOn(i.key)).length, tg.length)
  }).join('')

  // YOUR LISTS: the non-empty custom lists with their line counts
  const filled = LISTS.map((l, i) => [l, listCounts[i]]).filter(([, n]) => n > 0)
  $('lists_card').innerHTML = filled.length
    ? `<a class="card lists_card" href="#hiding/lists">` + filled.map(([l, n]) => {
        const [lt] = L(l)
        return `<div class="lrow"><div class="lrow_ic">${icon(LIST_ICON[l.file] || 'lists')}</div>` +
          `<div class="lrow_body"><div class="lrow_t">${esc(lt)}</div><div class="lrow_f mono">${l.file}</div></div>` +
          `<span class="lrow_n">${esc(countText(l, n))}</span></div>`
      }).join('') + `</a>`
    : `<a class="card lists_empty" href="#hiding/lists"><span>${esc(t('page.listsd'))}</span></a>`

  // DEVICE: info rows, with a Copy link in the section header
  const bootVal = safeMode ? t('k.safemode') : t('k.safe')
  const rows = [
    [t('dev.model'), [man, model].filter(Boolean).join(' ')],
    [t('dev.android'), rel ? `${rel}${sdk ? ` · SDK ${sdk}` : ''}` : ''],
    [t('dev.patch'), patch],
    [t('dev.kernel'), kver],
    [t('dev.selinux'), selinux ? (enforcing ? t('k.enforcing') : t('k.permissive')) : ''],
    [t('dev.abi'), arch],
    [t('dev.rom'), romShort()],
    [t('dev.susfs'), version || '—'],
    [t('dev.boot'), bootVal],
  ].filter(([, v]) => v)
  $('device').innerHTML = rows.map(([k, v]) => `<div class="drow"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')
  $('device_copy').onclick = () => copyText('NextSUSFS\n' + rows.map(([k, v]) => `${k}: ${v}`).join('\n'))

  // TOOLS: quick links to logs, backup, trace check and a reboot action
  const tools =
    toolCard('logs', t('ht.bootlog'), t('ht.bootlogd'), { href: '#hiding/logs' }) +
    toolCard('backup', t('ht.backup'), t('ht.backupd'), { href: '#hiding/backup' }) +
    (SPECIAL.scan ? toolCard('scan', t('ht.trace'), t('ht.traced'), { href: '#hiding/scan' }) : '') +
    toolCard('power', t('ht.reboot'), t('ht.rebootd'), { id: 'tool_reboot', cls: 'danger' })
  $('tools_cards').innerHTML = tools
  $('tool_reboot').onclick = reboot

  // Boot-loop protection: if the module skipped hiding this boot, warn and offer a retry.
  const safebar = $('safebar')
  if (safeMode) {
    safebar.className = 'alert show warn'
    $('safebar_ic').innerHTML = STATUS.warn
    $('safebar_t').textContent = t('safe.title')
    $('safebar_d').textContent = t('safe.desc')
    const btn = $('safebar_btn')
    btn.textContent = t('safe.reboot')
    btn.onclick = reboot
  } else safebar.className = 'alert'
}

/* ---------- custom ROM suggestions ----------
   Only on a custom ROM, only options that are still off, never applied without the user
   picking them and pressing the button. "Later" hides the card for this ROM. */
const SUGGEST_KEY = '/NextSUSFS/romSuggestDismissed'
function suggestedItems() {
  const keys = ['config_clean_build_identity', 'config_hide_custom_rom_paths', 'config_rom_props']
  if (rom.name === 'lineage') keys.push('config_hide_lineage_strings')
  const all = PAGES.flatMap((p) => p.items)
  return keys.map((k) => all.find((i) => i.key === k)).filter((i) => i && !isOn(i.key))
}
function renderSuggestions() {
  const box = $('suggest')
  let dismissed = ''
  try { dismissed = localStorage.getItem(SUGGEST_KEY) || '' } catch (e) {}
  const items = rom.type === 'custom' ? suggestedItems() : []
  if (!items.length || dismissed === (rom.name || 'custom')) { box.innerHTML = ''; return }
  const name = ROM_NAMES[rom.name] || rom.name || t('rom.custom')
  box.innerHTML = `<div class="sug"><div class="sug_t">${esc(t('sug.title').replace('%s', name))}</div>` +
    `<div class="sug_d">${esc(t('sug.desc'))}</div>` +
    items.map((i) => {
      const [title, desc] = L(i)
      return `<label class="sug_row"><input type="checkbox" data-sug="${i.key}"><span class="box"></span>` +
        `<span class="sug_body"><span class="sug_rt">${esc(title)}</span><span class="sug_rd">${esc(desc)}</span></span></label>`
    }).join('') +
    `<div class="sug_btns"><button type="button" class="btn small" id="sug_apply"></button><button type="button" class="btn small ghost" id="sug_later">${esc(t('sug.later'))}</button></div></div>`
  const apply = $('sug_apply')
  const update = () => {
    const n = box.querySelectorAll('input[data-sug]:checked').length
    apply.textContent = t('sug.apply').replace('%s', n)
    apply.classList.toggle('off', n === 0)
  }
  box.querySelectorAll('input[data-sug]').forEach((c) => c.addEventListener('change', update))
  update()
  apply.addEventListener('click', async () => {
    const picked = [...box.querySelectorAll('input[data-sug]:checked')].map((c) => c.getAttribute('data-sug'))
    if (!picked.length) return
    for (const key of picked) await setConfig(key, '1')
    toast(t('sug.applied'))
    renderSuggestions()
  })
  $('sug_later').addEventListener('click', () => {
    try { localStorage.setItem(SUGGEST_KEY, rom.name || 'custom') } catch (e) {}
    box.innerHTML = ''
  })
}

/* ---------- hiding hub ---------- */
function tile(href, ic, title, sub) {
  return `<a class="tile" href="${href}"><div class="tile_ic">${icon(ic)}</div>` +
    `<div class="tile_t">${esc(title)}</div><div class="tile_d">${esc(sub)}</div></a>`
}
function renderHub() {
  $('hub_hiding').innerHTML =
    tile('#hiding/features', 'features', t('page.features'), `${featCount()}/${FEATURES.length} · ${t('page.featuresd')}`) +
    visiblePages().map((p) => {
      const tg = toggles(p); const on = tg.filter((i) => isOn(i.key)).length
      return tile(`#hiding/${p.id}`, p.icon, L(p.t), `${on}/${tg.length} · ${L(p.d)}`)
    }).join('')
  $('hub_manage').innerHTML =
    tile('#hiding/scan', 'scan', t('page.scan'), t('page.scand')) +
    tile('#hiding/lists', 'lists', t('page.lists'), t('page.listsd')) +
    tile('#hiding/logs', 'logs', t('page.logs'), t('page.logsd')) +
    tile('#hiding/backup', 'backup', t('page.backup'), t('page.backupd'))
}

/* ---------- single pages ---------- */
function switchRow(key, title, desc, warn, isNew) {
  return `<div class="row"><div class="row_body"><div class="row_title">${esc(title)}${isNew ? ` <span class="chip newc">${esc(t('new'))}</span>` : ''}</div>` +
    (desc ? `<div class="row_sub">${esc(desc)}</div>` : '') +
    (warn ? `<div class="row_warn">${esc(warn)}</div>` : '') + '</div>' +
    `<label class="switch"><input type="checkbox" aria-label="${esc(title)}" data-key="${key}" ${isOn(key) ? 'checked' : ''}><span class="slider"></span></label></div>`
}
function bindSwitches(root) {
  root.querySelectorAll('input[data-key]').forEach((input) => {
    input.addEventListener('change', async () => {
      const ok = await setConfig(input.getAttribute('data-key'), input.checked ? '1' : '0')
      if (!ok) input.checked = !input.checked
    })
  })
}

function renderConfigPage(page) {
  const body = $('page_body')
  let html = `<div class="page_head"><div class="page_ic">${icon(page.icon)}</div><div class="page_d">${esc(L(page.d))}</div></div>`
  if (page.note) html += `<div class="note top">${esc(L(page.note))}</div>`
  html += '<div class="card">' + page.items.map((item) => {
    const [title, desc, warn] = L(item)
    if (!item.type) return switchRow(item.key, title, desc, warn, item.isNew)
    const val = cfg[item.key] ?? item.dflt
    return `<div class="row col"><div class="row_body"><div class="row_title">${esc(title)}</div><div class="row_sub">${esc(desc)}</div></div>` +
      `<div class="field"><input class="input" dir="ltr" spellcheck="false" autocomplete="off" aria-label="${esc(title)}" data-text="${item.key}" value="${esc(val)}" placeholder="${esc(item.dflt)}">` +
      `<button type="button" class="btn small" data-save="${item.key}">${t('text.save')}</button></div></div>`
  }).join('') + '</div>'
  // Properties page: a button that puts spoofed properties back to their real values now.
  if (page.id === 'props') {
    html += `<div class="card"><div class="row col"><div class="row_body"><div class="row_title">${esc(t('props.restore'))}</div>` +
      `<div class="row_sub">${esc(t('props.restoredesc'))}</div></div>` +
      `<button type="button" class="btn small" id="prop_restore">${esc(t('props.restore'))}</button></div></div>`
  }
  body.innerHTML = html
  if (page.id === 'props') {
    $('prop_restore').addEventListener('click', async () => {
      await exec(`. ${MODULE}/utils.sh; restore_original_props`)
      toast(t('props.restored'))
    })
  }
  bindSwitches(body)
  body.querySelectorAll('[data-save]').forEach((btn) => btn.addEventListener('click', async () => {
    const key = btn.getAttribute('data-save')
    const item = page.items.find((i) => i.key === key)
    const input = body.querySelector(`[data-text="${key}"]`)
    const v = input.value.trim()
    if (!item.pattern.test(v)) { input.classList.add('bad'); toast(t('text.invalid')); return }
    input.classList.remove('bad')
    if (await setConfig(key, v, true)) toast(t('pending.title'))
  }))
}

function renderFeaturesPage() {
  $('page_body').innerHTML =
    `<div class="page_head"><div class="page_ic">${icon('features')}</div><div class="page_d">${esc(t('page.featuresd'))}</div></div>` +
    `<div class="note top">${esc(t('page.featuresnote'))}</div>` +
    '<div class="card">' + FEATURES.map((f) => {
      const on = featOn(f)
      return `<div class="row"><div class="row_body"><div class="row_title">${esc(t('f.' + f.key))}</div><div class="row_sub mono">${f.key}</div></div>` +
        `<div class="row_val ${on ? 'st_on' : 'st_off'}"><span class="dot ${on ? 'on' : 'neutral'}"></span>${on ? t('on') : t('off')}</div></div>`
    }).join('') + '</div>'
}

async function renderListsPage() {
  const body = $('page_body')
  const contents = await Promise.all(LISTS.map((l) => out(`cat ${DATA}/${l.file} 2>/dev/null`)))
  body.innerHTML =
    `<div class="page_head"><div class="page_ic">${icon('lists')}</div><div class="page_d">${esc(t('page.listsd'))}</div></div>` +
    `<div class="note top">${esc(t('page.listsnote'))}</div>` +
    LISTS.map((l, i) => {
      const [title, desc, hint, warn] = L(l)
      const n = contents[i].split('\n').filter((s) => s.trim() && !s.trim().startsWith('#')).length
      return `<div class="card pad"><div class="list_head"><div><div class="row_title">${esc(title)}</div><div class="row_sub">${esc(desc)}</div>` +
        `${hint ? `<div class="row_sub" style="white-space:pre-line;margin-top:6px">${esc(hint)}</div>` : ''}` +
        `${warn ? `<div class="row_warn">${esc(warn)}</div>` : ''}</div>` +
        `<span class="chip" data-count="${i}">${esc(countText(l, n))}</span></div>` +
        `<textarea class="area" dir="ltr" spellcheck="false" autocomplete="off" aria-label="${esc(title)}" data-list="${i}" placeholder="${esc(l.placeholder || '/data/adb/example')}">${esc(contents[i])}</textarea>` +
        `<div class="btn_row"><span class="mono faint">${l.file}</span><button type="button" class="btn small" data-savelist="${i}">${t('list.save')}</button></div></div>`
    }).join('')
  body.querySelectorAll('[data-savelist]').forEach((btn) => btn.addEventListener('click', async () => {
    const i = Number(btn.getAttribute('data-savelist'))
    const area = body.querySelector(`[data-list="${i}"]`)
    const lines = area.value.replace(/\r/g, '').split('\n')
    const l = LISTS[i]
    const ok = (s) => listLineOk(l.kind, cleanLine(s))
    const bad = lines.findIndex((s) => cleanLine(s) && !cleanLine(s).startsWith('#') && !ok(s))
    if (bad >= 0) { area.classList.add('bad'); toast(t(BAD_KEY[l.kind] || 'list.bad').replace('%s', bad + 1)); return }
    area.classList.remove('bad')
    const entries = lines.map(cleanLine).filter((s) => s && !s.startsWith('#'))
    // A list whose entries get deleted: ask before saving a new entry
    if (l.destructive) {
      const before = new Set(contents[i].split('\n').map(cleanLine))
      if (entries.some((s) => !before.has(s)) && !(await confirmBox(t('list.confirmdel'), t('list.confirmdeld')))) return
    }
    const text = lines.map(cleanLine).join('\n').replace(/\n+$/, '') + '\n'
    const r = await exec(`echo '${b64(text)}' | base64 -d > ${DATA}/${l.file}`)
    if (r.errno === 0) {
      contents[i] = text
      markPending()
      // The uid filter can be set without a reboot. Entries passed PKG_RE, so the joined
      // list holds only letters, digits, _ . and commas.
      let applied = false
      if (l.live === 'uidfilter' && entries.length) {
        applied = (await exec(`susfs set_sus_path_uid_filter '${entries.join(',')}'`)).errno === 0
      }
      toast(t(applied ? 'list.applied' : 'list.saved'))
      body.querySelector(`[data-count="${i}"]`).textContent = countText(l, entries.length)
    }
  }))
}

async function renderLogsPage() {
  const body = $('page_body')
  const [actions, stages] = await Promise.all([out(`cat ${DATA}/logs.txt 2>/dev/null`), out(`cat ${DATA}/log.txt 2>/dev/null`)])
  const block = (id, title, text, file) =>
    `<div class="sec">${esc(title)}</div><div class="card pad"><pre class="log" id="${id}">${esc(text || t('logs.empty'))}</pre>` +
    `<div class="btn_row"><span class="mono faint">${file}</span><div class="btns">` +
    `<button type="button" class="btn small ghost" data-copy="${id}">${t('logs.copy')}</button><button type="button" class="btn small ghost" data-clear="${file}">${t('logs.clear')}</button></div></div></div>`
  body.innerHTML =
    `<div class="page_head"><div class="page_ic">${icon('logs')}</div><div class="page_d">${esc(t('page.logsd'))}</div></div>` +
    (isOn('config_brene_logs') ? '' : `<div class="note top">${esc(t('logs.off'))}</div>`) +
    block('log_actions', t('logs.actions'), actions, 'logs.txt') + block('log_stages', t('logs.stages'), stages, 'log.txt')
  body.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText($(b.getAttribute('data-copy')).textContent)))
  body.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', async () => {
    await exec(`true > ${DATA}/${b.getAttribute('data-clear')}`); toast(t('logs.cleared')); renderLogsPage()
  }))
}
function copyText(text) {
  const done = () => toast(t('logs.copied'))
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select()
    try { document.execCommand('copy'); done() } catch (e) {}
    ta.remove()
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback)
  else fallback()
}

async function renderBackupPage() {
  const body = $('page_body')
  const secs = Number(await out(`[ -f ${BACKUP}/config.sh ] && date -r ${BACKUP}/config.sh +%s`))
  const when = secs ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(secs * 1000) : ''
  const action = (id, ic, title, desc, cls = '') =>
    `<button type="button" class="row act ${cls}" data-act="${id}"${cls.includes('disabled') ? ' disabled' : ''}><div class="row_ic">${icon(ic)}</div><div class="row_body"><div class="row_title">${esc(title)}</div><div class="row_sub">${esc(desc)}</div></div><div class="chev">${icon('next')}</div></button>`
  body.innerHTML =
    `<div class="page_head"><div class="page_ic">${icon('backup')}</div><div class="page_d">${esc(when ? t('backup.last').replace('%s', when) : t('backup.none'))}</div></div>` +
    '<div class="card">' +
    action('export', 'download', t('backup.export'), t('backup.exportd')) +
    action('import', 'upload', t('backup.import'), t('backup.importd'), when ? '' : 'disabled') +
    action('reset', 'reset', t('backup.reset'), t('backup.resetd'), 'danger') +
    '</div>' + `<div class="note">${esc(t('backup.warn'))}</div>`
  const files = `config.sh ${LISTS.map((l) => l.file).join(' ')}`
  body.querySelector('[data-act="export"]').addEventListener('click', async () => {
    const r = await exec(`mkdir -p ${BACKUP} && cd ${DATA} && cp ${files} ${BACKUP}/ 2>/dev/null; [ -f ${BACKUP}/config.sh ]`)
    toast(r.errno === 0 ? t('backup.done') : 'Error'); renderBackupPage()
  })
  body.querySelector('[data-act="import"]').addEventListener('click', async () => {
    if (!when || !(await confirmBox(t('backup.confirmimport'), t('backup.confirmimportd')))) return
    // The backup sits in shared storage, which any app with storage access can write, and
    // config.sh is sourced as root at boot, so nothing is copied as is. Only keys this
    // config already has are taken, with the same values the WebUI itself writes, and list
    // lines must pass the editor's checks. A redirect target must live under /data/adb:
    // its owner, mode and SELinux label are changed to match the file it stands in for.
    const saved = await out(`cat ${BACKUP}/config.sh 2>/dev/null`)
    for (const line of saved.split('\n')) {
      const m = line.trim().match(/^(config_[a-z0-9_]+)=(.*)$/)
      if (!m || !(m[1] in cfg)) continue
      const quoted = m[2].match(/^'([A-Za-z0-9._+:#\- ]{0,96})'$/)
      if (/^[01]$/.test(m[2])) await setConfig(m[1], m[2])
      else if (quoted) await setConfig(m[1], quoted[1], true)
    }
    for (const l of LISTS) {
      const text = await out(`cat ${BACKUP}/${l.file} 2>/dev/null`)
      if (!text.trim()) continue
      const lines = text.replace(/\r/g, '').split('\n').map(cleanLine).filter((s) => !s || s.startsWith('#') ||
        (listLineOk(l.kind, s) && (l.kind !== 'redirect' || s.split(/\s+/)[1].startsWith('/data/adb/'))))
      // Entries of the delete list remove app folders: a backup must not add one unasked
      if (l.destructive) {
        const now = new Set((await out(`cat ${DATA}/${l.file} 2>/dev/null`)).split('\n').map(cleanLine))
        if (lines.some((s) => s && !s.startsWith('#') && !now.has(s)) &&
          !(await confirmBox(t('list.confirmdel'), t('list.confirmdeld')))) continue
      }
      await exec(`echo '${b64(lines.join('\n').replace(/\n+$/, '') + '\n')}' | base64 -d > ${DATA}/${l.file}`)
    }
    await loadConfig(); markPending(); toast(t('backup.restored'))
  })
  body.querySelector('[data-act="reset"]').addEventListener('click', async () => {
    if (!(await confirmBox(t('backup.confirmreset'), t('backup.confirmresetd')))) return
    const r = await exec(`cp ${MODULE}/config.sh ${CONFIG}`)
    if (r.errno === 0) { await loadConfig(); markPending(); toast(t('backup.resetdone')) }
  })
}

/* ---------- tools ---------- */
async function renderTools() {
  const apps = document.querySelectorAll('#tools-detectors .row[data-app]')
  await Promise.all([...apps].map(async (row) => {
    const pkg = row.getAttribute('data-app')
    const st = row.querySelector('.status')
    const installed = (await exec(`pm path ${pkg}`)).errno === 0
    st.innerHTML = installed
      ? `<button type="button" class="btn small ghost" data-open="${pkg}">${t('tools.open')}</button>`
      : `<span class="dot neutral"></span>${esc(t('tools.notinstalled'))}`
  }))
  const rows = document.querySelectorAll('#tools-stack .row, #tools-hiding .row, #tools-integrity .row, #tools-conflict .row, #tools-untested .row')
  await Promise.all([...rows].map(async (row) => {
    const id = row.getAttribute('data-module')
    const st = row.querySelector('.status')
    const installed = await exists(`/data/adb/modules/${id}`)
    const disabled = installed && await exists(`/data/adb/modules/${id}/disable`)
    const conflict = row.closest('#tools-conflict, #tools-untested')
    // some modules share an id (AlwaysStrong uses tricky_store), so check the name too
    const wantName = row.getAttribute('data-name')
    const name = installed && wantName
      ? ((await out(`cat /data/adb/modules/${id}/module.prop`)).split('\n').find((l) => l.startsWith('name='))?.slice(5).trim() || '')
      : ''
    let text, dot
    if (!installed) { text = t('tools.notinstalled'); dot = 'neutral' }
    else if (wantName && !name.toLowerCase().includes(wantName.toLowerCase())) { text = t('tools.other'); dot = 'off' }
    else if (disabled) { text = t('tools.disabled'); dot = 'neutral' }
    else { text = t('tools.installed'); dot = conflict ? 'off' : 'on' }
    st.innerHTML = `<span class="dot ${dot}"></span>${esc(text)}`
  }))
}

/* ---------- settings ---------- */
async function renderSettings() {
  document.querySelectorAll('#theme_seg .seg_btn').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-theme-opt') === themePref)
    b.onclick = () => {
      themePref = b.getAttribute('data-theme-opt')
      try { localStorage.setItem(THEME_KEY, themePref) } catch (e) {}
      applyTheme(themePref)
      document.querySelectorAll('#theme_seg .seg_btn').forEach((x) => x.classList.toggle('active', x === b))
    }
  })
  document.querySelectorAll('#lang_seg .seg_btn').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-lang') === langPref)
    b.onclick = () => {
      try { localStorage.setItem(LANG_KEY, b.getAttribute('data-lang')) } catch (e) {}
      location.reload()
    }
  })
  const g = $('settings_general')
  g.innerHTML = switchRow('config_brene_logs', t('settings.logs'), t('settings.logsd')) +
    `<button type="button" class="row act" id="reboot_row"><div class="row_ic">${icon('power')}</div><div class="row_body"><div class="row_title">${esc(t('settings.reboot'))}</div>` +
    `<div class="row_sub">${esc(t('settings.rebootd'))}</div></div><div class="chev">${icon('next')}</div></button>`
  bindSwitches(g)
  $('reboot_row').addEventListener('click', reboot)
  $('about-version').textContent =
    (await out(`cat ${MODULE}/module.prop`)).split('\n').find((l) => l.startsWith('version='))?.split('=')[1] || '—'
}

/* ---------- open an installed detection app ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]')
  if (!b) return
  const pkg = b.getAttribute('data-open')
  if (!/^[a-z0-9_.]+$/i.test(pkg)) return
  // force-stop first so a stale instance of the Play Integrity checker starts clean (BRENE e66af9e)
  const stop = pkg === 'gr.nikolasspyr.integritycheck' ? `cmd activity force-stop ${pkg}; ` : ''
  exec(`${stop}cmd activity start -n "$(cmd package resolve-activity --brief ${pkg} | tail -n 1)"`)
})

/* ---------- links ---------- */
// The WebUI is a WebView: following a link would replace the app with the page. Hand
// developer links to the system browser instead.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="https://"]')
  if (!a) return
  e.preventDefault()
  const url = a.href.replace(/'/g, '')
  if (typeof ksu === 'undefined') { window.open(url, '_blank'); return }
  exec(`cmd activity start -a android.intent.action.VIEW -d '${url}'`)
})

/* ---------- router ---------- */
// #home, #hiding, #tools, #settings, or #hiding/<page>. Hash routing gives the WebView a
// history, so the system back gesture returns from a page to the hub.
const TABS = ['home', 'hiding', 'tools', 'settings']
const SPECIAL = {
  features: { title: () => t('page.features'), render: renderFeaturesPage },
  lists: { title: () => t('page.lists'), render: renderListsPage },
  logs: { title: () => t('page.logs'), render: renderLogsPage },
  backup: { title: () => t('page.backup'), render: renderBackupPage },
  scan: { title: () => t('page.scan'), render: renderScanPage },
}

/* ---------- trace check ----------
   Honest probing: property traces are read live (resetprop changes them for everyone,
   root included). File-redirect traces are apps-only, so we cannot read the app view from
   this root shell; for those we report "covered" when the hiding option is on, "exposed"
   when the raw trace is present and the option is off. SELinux su domain is kernel-level. */
const ROM_RE = Object.keys(ROM_NAMES).join('|') + '|lineage|crdroid|evolution|test-keys|userdebug'

async function scanChecks() {
  const fp = await out('getprop ro.build.fingerprint')
  const romProps = await out(`resetprop 2>/dev/null | grep -icE '\\[(ro\\.(modversion|[a-z_]*\\.?build\\.(fingerprint|description|flavor)))' ; true`)
  const romNamed = await out(`resetprop 2>/dev/null | grep -iE '${ROM_RE}' | grep -ivE 'fingerprint|description|flavor|display|incremental' | head -1`)
  const dbgExists = await exists('/debug_ramdisk')

  const checks = []
  // 1) build fingerprint (live)
  const fpDirty = /test-keys|userdebug|eng\.|lineage|crdroid|evolution/i.test(fp)
  checks.push({ t: t2('بصمة البناء', 'Build fingerprint'), d: 'ro.build.fingerprint',
    state: fp ? (fpDirty ? 'exposed' : 'clean') : 'clean', fix: '#hiding/rom', live: true })
  // 2) ROM-named properties still present (live)
  checks.push({ t: t2('خصائص باسم الروم', 'ROM-named properties'), d: 'resetprop',
    state: romNamed ? 'exposed' : 'clean', fix: '#hiding/rom', live: true,
    detail: romNamed || '' })
  // 3) sepolicy / policy files (configured)
  checks.push({ t: t2('نصوص الروم في السياسة', 'ROM strings in policy'), d: 'sepolicy.cil / file_contexts',
    state: isOn('config_hide_lineage_strings') ? 'hidden' : 'exposed', fix: '#hiding/rom' })
  // 4) init .rc root lines (configured)
  checks.push({ t: t2('أسطر الروت في init', 'Root lines in init'), d: 'init .rc',
    state: isOn('config_hide_root_rc_lines') ? 'hidden' : 'exposed', fix: '#hiding/rom' })
  // 5) /debug_ramdisk timestamp (configured, every ROM)
  if (dbgExists) checks.push({ t: t2('وقت /debug_ramdisk', '/debug_ramdisk time'), d: '/debug_ramdisk',
    state: isOn('config_old_debug_ramdisk_time') ? 'hidden' : 'exposed', fix: '#hiding/paths' })
  // 6) framework jar (cannot hide safely)
  checks.push({ t: t2('ملف framework', 'Framework jar'), d: 'org.*.platform.jar',
    state: 'cant', note: t2('إخفاؤه يكسر التطبيقات', 'Hiding it breaks apps') })
  // 7) SELinux su domain (kernel-level)
  checks.push({ t: t2('سياسة SELinux', 'SELinux policy'), d: 'su domain',
    state: 'cant', note: t2('على مستوى النواة', 'Kernel level') })
  return checks
}
const t2 = (ar, en) => (lang === 'ar' ? ar : en)

async function renderScanPage() {
  const body = $('page_body')
  body.innerHTML = `<div class="page_head"><div class="page_ic">${icon('scan')}</div><div class="page_d">${esc(t('page.scand'))}</div></div>` +
    `<div class="note top">${esc(t('scan.note'))}</div><div class="scanhero"><div class="spin sm"></div></div>`
  const checks = await scanChecks()
  const coverable = checks.filter((c) => c.state !== 'cant')
  const good = coverable.filter((c) => c.state === 'hidden' || c.state === 'clean').length
  const pill = (c) => {
    if (c.state === 'hidden' || c.state === 'clean')
      return `<div class="row_val st_on"><span class="dot on"></span>${t(c.state === 'clean' ? 'scan.clean' : 'scan.hidden')}</div>`
    if (c.state === 'cant')
      return `<div class="row_val" style="color:var(--desc)"><span class="dot neutral"></span>${t('scan.cant')}</div>`
    return `<div class="row_val st_off" style="color:var(--amber)"><span class="dot off"></span>${t('scan.exposed')}</div>`
  }
  body.innerHTML = `<div class="page_head"><div class="page_ic">${icon('scan')}</div><div class="page_d">${esc(t('page.scand'))}</div></div>` +
    `<div class="note top">${esc(t('scan.note'))}</div>` +
    `<div class="scanhero"><div class="scannum">${good}/${coverable.length}</div><div class="scanlbl">${esc(t('scan.coveredn').replace('%a','').replace('/%b','').trim()||'')}</div>` +
    `<button type="button" class="btn small ghost" id="scan_run">${icon('reset')}${t('scan.run')}</button></div>` +
    '<div class="card">' + checks.map((c) =>
      `<div class="row"><div class="row_body"><div class="row_title">${esc(c.t)}</div>` +
      `<div class="row_sub mono">${esc(c.detail ? c.detail.slice(0,60) : c.d)}</div>` +
      (c.note ? `<div class="row_warn">${esc(c.note)}</div>` : '') +
      (c.state === 'exposed' && c.fix ? `<a class="chip fixc" href="${c.fix}">${t('scan.fix')}</a>` : '') +
      '</div>' + pill(c) + '</div>').join('') + '</div>'
  $('scan_run').addEventListener('click', renderScanPage)
}

/* ---------- floating navbar ---------- */
// A pill slides behind the active icon; dragging across the bar moves it with the finger
// and lifting the finger opens the nearest tab. The bar hides while scrolling down.
let navTab = null
let navDragged = false

function navButtons() { return [...document.querySelectorAll('.nav_btn')] }

function navPillTo(btn, instant) {
  const pill = $('nav_pill'), bar = $('navbar')
  if (!pill || !btn) return
  const cap = btn.querySelector('.nav_cap').getBoundingClientRect(), box = bar.getBoundingClientRect()
  pill.classList.toggle('instant', !!instant)
  pill.style.width = `${cap.width}px`
  pill.style.height = `${cap.height}px`
  pill.dataset.y = cap.top - box.top
  pill.style.transform = `translate(${cap.left - box.left}px, ${pill.dataset.y}px)`
  if (instant) requestAnimationFrame(() => pill.classList.remove('instant'))
}

function navSelect(tab) {
  const btn = navButtons().find((b) => b.getAttribute('data-tab') === tab)
  navPillTo(btn, navTab === null)
  if (navTab !== null && navTab !== tab && btn) {
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop')
  }
  navTab = tab
  $('navbar_support').classList.remove('hide')
}

function navNearest(x) {
  let best = null, dist = Infinity
  for (const b of navButtons()) {
    const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x)
    if (d < dist) { dist = d; best = b }
  }
  return best
}

function initNavbar() {
  const bar = $('navbar'), pill = document.createElement('div')
  pill.id = 'nav_pill'
  bar.prepend(pill)

  navButtons().forEach((b) => b.addEventListener('click', () => {
    if (navDragged) return
    location.hash = b.getAttribute('data-tab')
  }))

  let startX = 0, active = false
  bar.addEventListener('pointerdown', (e) => { startX = e.clientX; active = true; navDragged = false })
  bar.addEventListener('pointermove', (e) => {
    if (!active) return
    if (!navDragged && Math.abs(e.clientX - startX) < 8) return
    if (!navDragged) { navDragged = true; bar.classList.add('dragging'); bar.setPointerCapture(e.pointerId) }
    const box = bar.getBoundingClientRect(), w = pill.offsetWidth
    const x = Math.min(Math.max(e.clientX - box.left - w / 2, 6), box.width - w - 6)
    pill.style.transform = `translate(${x}px, ${pill.dataset.y || 0}px)`
    const near = navNearest(e.clientX)
    navButtons().forEach((b) => b.classList.toggle('near', b === near))
  })
  const end = (e) => {
    if (!active) return
    active = false
    if (!navDragged) return
    bar.classList.remove('dragging')
    navButtons().forEach((b) => b.classList.remove('near'))
    const near = navNearest(e.clientX)
    const tab = near?.getAttribute('data-tab')
    if (tab && tab !== navTab) location.hash = tab
    else navSelect(navTab)
    setTimeout(() => { navDragged = false }, 0)
  }
  bar.addEventListener('pointerup', end)
  bar.addEventListener('pointercancel', end)

  let lastY = window.scrollY, ticking = false
  window.addEventListener('scroll', () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      const y = window.scrollY, dy = y - lastY
      if (y < 40 || dy < -6) $('navbar_support').classList.remove('hide')
      else if (dy > 6) $('navbar_support').classList.add('hide')
      lastY = y
      ticking = false
    })
  }, { passive: true })

  const replace = () => navPillTo(navButtons().find((b) => b.getAttribute('data-tab') === navTab), true)
  window.addEventListener('resize', replace)
  document.fonts?.ready.then(replace)
}

let brandMark = ''
async function route() {
  const [tab0, sub] = location.hash.replace(/^#/, '').split('/')
  const tab = TABS.includes(tab0) ? tab0 : 'home'
  const special = sub && SPECIAL[sub]
  const page = sub && PAGES.find((p) => p.id === sub)
  const inPage = tab === 'hiding' && (special || page)

  document.querySelectorAll('.nav_btn').forEach((b) => {
    const on = b.getAttribute('data-tab') === tab
    b.classList.toggle('active', on)
    b.querySelector('.nav_ic').style.backgroundImage = `url(./assets/${b.getAttribute('data-tab')}/${on ? 'filled' : 'outlined'}.svg)`
  })
  navSelect(tab)
  const panel = inPage ? 'page' : tab
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.getAttribute('data-panel') === panel))
  $('back').classList.toggle('show', !!inPage)
  /* INFO: the name is drawn lettering (index.html); a page title replaces it while a page is open. */
  if (!brandMark) brandMark = $('brand').innerHTML
  if (inPage) $('brand').textContent = special ? special.title() : L(page.t)
  else $('brand').innerHTML = brandMark
  window.scrollTo(0, 0)

  if (inPage) { if (special) await special.render(); else renderConfigPage(page) }
  else if (tab === 'home') await renderHome()
  else if (tab === 'hiding') renderHub()
  else if (tab === 'tools') await renderTools()
  else if (tab === 'settings') await renderSettings()
}

async function refresh() {
  await Promise.all([loadConfig(), loadKernel()])
  await route()
  $('updated').textContent = new Date().toLocaleTimeString(lang === 'ar' ? 'ar-u-nu-latn' : [], { hour: '2-digit', minute: '2-digit' })
}

applyI18n()
restorePending()
$('back').innerHTML = icon('back')
initNavbar()
$('back').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = 'hiding' })
$('refresh').addEventListener('click', refresh)
$('pending_reboot').addEventListener('click', reboot)
window.addEventListener('hashchange', route)
refresh().finally(() => { $('loading').style.display = 'none' })
