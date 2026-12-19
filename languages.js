// languages.js — language metadata and translations (Tiếng Việt / English / 中文)
// Loaded before i18n.js; exposes LANGUAGES and TRANSLATIONS as globals.
// To add another language: add an entry to LANGUAGES and a full dictionary to TRANSLATIONS.

const LANGUAGES = {
  vi: { name: 'Tiếng Việt', code: 'VI', htmlLang: 'vi', locale: 'vi-VN' },
  en: { name: 'English', code: 'EN', htmlLang: 'en', locale: 'en-US' },
  zh: { name: '中文', code: '中文', htmlLang: 'zh-CN', locale: 'zh-CN' }
};

const TRANSLATIONS = {
  // ───────────── Tiếng Việt ─────────────
  vi: {
    pageTitle: 'Volume Shader BM — GPU Benchmark 3D Mandelbulb',

    metaRes: 'Res',
    metaScore: 'Điểm số',
    metaGpu: 'GPU',
    gpuDetecting: 'Đang dò...',

    autoRotateTitle: 'Bật/tắt tự động xoay 360°',
    autoRotate: 'Tự xoay',
    settingsTitle: 'Cài đặt mức tải GPU',
    stressTest: 'Stress Test',
    fullscreenTitle: 'Toàn màn hình',
    langTitle: 'Ngôn ngữ',

    panelAria: 'Cài đặt hiệu năng GPU',
    panelTitle: 'Mức tải GPU',

    presetLight: 'Nhẹ',
    presetHigh: 'Cao',
    presetBm: 'Cực nặng (BM)',
    presetUltra: 'Hủy diệt',

    ctrlScale: 'Độ phân giải (Scale)',
    ctrlSteps: 'Số bước Raymarch',
    ctrlIter: 'Độ lặp Fractal',
    ctrlPower: 'Bậc Mandelbulb (Power)',
    ctrlSpeed: 'Tốc độ tự xoay',

    toggleAO: 'Bóng đổ mềm & AO siêu nặng',
    toggleSSAA: 'Supersampling 4× (Đốt GPU)',
    toggleMorph: 'Morphing nhịp thở nhẹ',

    resetCam: 'Đặt lại góc nhìn',
    hideHud: 'Ẩn FPS (H)',
    showHud: 'Hiện FPS (H)',

    hint: 'Kéo tay/chuột xoay 360° • Cuộn/Chụm để phóng to • Nhấp đúp để đặt lại',

    modalTitle: 'Cảnh báo chế độ Hủy diệt',
    modalBody: 'Chế độ này sẽ ép GPU chạy ở mức tải tối đa, có thể gây giật lag nặng, đứng máy tạm thời, nóng máy và hao pin nhanh trên điện thoại hoặc máy tính cấu hình yếu.',
    modalSpecs: 'Scale 1.75× • 280 bước • 18 lần lặp • AO + SSAA 4×',
    modalConfirmText: 'Bạn có chắc chắn muốn kích hoạt chế độ <strong>Hủy diệt</strong> không?',
    modalCancel: 'Hủy bỏ',
    modalConfirm: 'Xác nhận kích hoạt',

    errorTitle: 'Không hỗ trợ WebGL',
    errorText: 'Trình duyệt hoặc thiết bị của bạn hiện chưa bật tăng tốc phần cứng WebGL để chạy Volume Shader BM.',

    'badge.light': 'NHẸ',
    'badge.high': 'CAO',
    'badge.bm': 'CỰC NẶNG',
    'badge.ultra': 'HỦY DIỆT',
    'badge.custom': 'TÙY CHỈNH',

    'short.light': 'Light',
    'short.high': 'High',
    'short.bm': 'BM',
    'short.ultra': 'Ultra',
    'short.custom': 'Custom'
  },

  // ───────────── English ─────────────
  en: {
    pageTitle: 'Volume Shader BM — GPU Benchmark 3D Mandelbulb',

    metaRes: 'Res',
    metaScore: 'Score',
    metaGpu: 'GPU',
    gpuDetecting: 'Detecting...',

    autoRotateTitle: 'Toggle 360° auto-rotate',
    autoRotate: 'Auto rotate',
    settingsTitle: 'GPU load settings',
    stressTest: 'Stress Test',
    fullscreenTitle: 'Fullscreen',
    langTitle: 'Language',

    panelAria: 'GPU performance settings',
    panelTitle: 'GPU load',

    presetLight: 'Light',
    presetHigh: 'High',
    presetBm: 'Extreme (BM)',
    presetUltra: 'Destroyer',

    ctrlScale: 'Resolution (Scale)',
    ctrlSteps: 'Raymarch steps',
    ctrlIter: 'Fractal iterations',
    ctrlPower: 'Mandelbulb power',
    ctrlSpeed: 'Auto-rotate speed',

    toggleAO: 'Soft shadows & heavy AO',
    toggleSSAA: '4× supersampling (burns GPU)',
    toggleMorph: 'Gentle breathing morph',

    resetCam: 'Reset view',
    hideHud: 'Hide FPS (H)',
    showHud: 'Show FPS (H)',

    hint: 'Drag to rotate 360° • Scroll/pinch to zoom • Double-tap to reset',

    modalTitle: 'Destroyer mode warning',
    modalBody: 'This mode forces the GPU to run at maximum load, which may cause heavy lag, temporary freezes, overheating and fast battery drain on phones or low-end computers.',
    modalSpecs: 'Scale 1.75× • 280 steps • 18 iterations • AO + SSAA 4×',
    modalConfirmText: 'Are you sure you want to activate <strong>Destroyer</strong> mode?',
    modalCancel: 'Cancel',
    modalConfirm: 'Confirm activation',

    errorTitle: 'WebGL not supported',
    errorText: 'Your browser or device does not currently have WebGL hardware acceleration enabled, so Volume Shader BM cannot run.',

    'badge.light': 'LIGHT',
    'badge.high': 'HIGH',
    'badge.bm': 'EXTREME',
    'badge.ultra': 'DESTROYER',
    'badge.custom': 'CUSTOM',

    'short.light': 'Light',
    'short.high': 'High',
    'short.bm': 'BM',
    'short.ultra': 'Ultra',
    'short.custom': 'Custom'
  },

  // ───────────── 中文 (简体) ─────────────
  zh: {
    pageTitle: 'Volume Shader BM — GPU 基准测试 3D Mandelbulb',

    metaRes: '分辨率',
    metaScore: '得分',
    metaGpu: 'GPU',
    gpuDetecting: '检测中...',

    autoRotateTitle: '开/关 360° 自动旋转',
    autoRotate: '自动旋转',
    settingsTitle: 'GPU 负载设置',
    stressTest: '压力测试',
    fullscreenTitle: '全屏',
    langTitle: '语言',

    panelAria: 'GPU 性能设置',
    panelTitle: 'GPU 负载',

    presetLight: '轻量',
    presetHigh: '高',
    presetBm: '极重 (BM)',
    presetUltra: '毁灭',

    ctrlScale: '分辨率 (Scale)',
    ctrlSteps: '光线步进次数',
    ctrlIter: '分形迭代次数',
    ctrlPower: 'Mandelbulb 阶数 (Power)',
    ctrlSpeed: '自动旋转速度',

    toggleAO: '柔和阴影与超重 AO',
    toggleSSAA: '4× 超采样（烧 GPU）',
    toggleMorph: '轻柔呼吸形变',

    resetCam: '重置视角',
    hideHud: '隐藏 FPS (H)',
    showHud: '显示 FPS (H)',

    hint: '拖动旋转 360° • 滚轮/双指缩放 • 双击重置',

    modalTitle: '毁灭模式警告',
    modalBody: '此模式会迫使 GPU 以最高负载运行，在手机或低配电脑上可能导致严重卡顿、暂时死机、发热和电量快速消耗。',
    modalSpecs: '缩放 1.75× • 280 步 • 18 次迭代 • AO + SSAA 4×',
    modalConfirmText: '确定要启用<strong>毁灭</strong>模式吗？',
    modalCancel: '取消',
    modalConfirm: '确认启用',

    errorTitle: '不支持 WebGL',
    errorText: '您的浏览器或设备尚未启用 WebGL 硬件加速，无法运行 Volume Shader BM。',

    'badge.light': '轻量',
    'badge.high': '高',
    'badge.bm': '极重',
    'badge.ultra': '毁灭',
    'badge.custom': '自定义',

    'short.light': '轻量',
    'short.high': '高',
    'short.bm': 'BM',
    'short.ultra': '毁灭',
    'short.custom': '自定义'
  }
};
