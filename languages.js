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
    presetLimit: 'Đạt giới hạn',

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

    limitModalTitle: 'Cảnh báo chế độ Đạt giới hạn',
    limitModalBody: 'Chế độ này đẩy mọi thông số lên mức tối đa của thanh trượt và ép GPU chạy hết công suất. Máy có thể giật lag cực nặng, đơ hình, treo trình duyệt, nóng máy và hao pin rất nhanh — nhất là trên điện thoại hoặc máy cấu hình yếu. Nếu trang bị treo, hãy đóng tab hoặc tải lại trang.',
    // {scale} {steps} {iter} {w} {h} {mp} are filled in by script.js
    limitSpecs: 'Scale {scale}× • {steps} bước • {iter} lần lặp • AO + SSAA 4×', // NBSP keeps "SSAA 4×" together when wrapping
    limitRes: 'Độ phân giải kết xuất: {w} × {h} ({mp} MP)',
    limitModalConfirmText: 'Bạn có chắc chắn muốn đạt tới <strong>giới hạn tối đa</strong> không?',

    metaTier: 'Hạng',
    tierOpenTitle: 'Xem Thang điểm chuẩn (Tier)',
    tierScaleBtn: 'Thang điểm chuẩn (Tier)',
    tierModalTitle: 'Thang điểm chuẩn (Tier)',
    tierYourScore: 'Điểm của bạn (ổn định)',
    tierMeasuring: 'Đang đo...',
    tierYou: '◀ Bạn',
    tierNote: 'Điểm = megapixel × độ nặng shader × FPS. Hạng được tính theo điểm trung vị trong ~3 giây gần nhất, nên không nhảy liên tục khi FPS dao động.',
    // {fps} is filled in by script.js
    tierCapNote: 'FPS đang rất cao (≥ {fps}) — có thể đã chạm trần tần số quét màn hình nên điểm bị chặn. Hãy tăng mức tải GPU để đo chính xác hơn.',
    tierClose: 'Đóng',
    'tier.S': 'Đỉnh cao',
    'tier.A': 'Rất mạnh',
    'tier.B': 'Mạnh',
    'tier.C': 'Trung bình',
    'tier.D': 'Yếu',
    'tier.E': 'Rất yếu',

    errorTitle: 'Không hỗ trợ WebGL',
    errorText: 'Trình duyệt hoặc thiết bị của bạn hiện chưa bật tăng tốc phần cứng WebGL để chạy Volume Shader BM.',

    'badge.light': 'NHẸ',
    'badge.high': 'CAO',
    'badge.bm': 'CỰC NẶNG',
    'badge.ultra': 'HỦY DIỆT',
    'badge.limit': 'GIỚI HẠN',
    'badge.custom': 'TÙY CHỈNH',

    'short.light': 'Light',
    'short.high': 'High',
    'short.bm': 'BM',
    'short.ultra': 'Ultra',
    'short.limit': 'Limit',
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
    presetLimit: 'Reach the limit',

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

    limitModalTitle: 'Reach-the-limit mode warning',
    limitModalBody: 'This mode pushes every setting to its slider maximum and forces the GPU to run at full power. It may cause extreme lag, frozen frames, a hung browser, overheating and very fast battery drain — especially on phones or low-end computers. If the page freezes, close the tab or reload it.',
    limitSpecs: 'Scale {scale}× • {steps} steps • {iter} iterations • AO + SSAA 4×',
    limitRes: 'Render resolution: {w} × {h} ({mp} MP)',
    limitModalConfirmText: 'Are you sure you want to <strong>reach the limit</strong>?',

    metaTier: 'Tier',
    tierOpenTitle: 'View benchmark scale (Tier)',
    tierScaleBtn: 'Benchmark scale (Tier)',
    tierModalTitle: 'Benchmark scale (Tier)',
    tierYourScore: 'Your score (stable)',
    tierMeasuring: 'Measuring...',
    tierYou: '◀ You',
    tierNote: 'Score = megapixels × shader workload × FPS. The tier uses the median score over the last ~3 seconds, so it does not jump around when FPS fluctuates.',
    tierCapNote: 'FPS is very high (≥ {fps}) — you may be hitting the display refresh rate, which caps the score. Raise the GPU load for a more accurate reading.',
    tierClose: 'Close',
    'tier.S': 'Elite',
    'tier.A': 'Excellent',
    'tier.B': 'Strong',
    'tier.C': 'Average',
    'tier.D': 'Weak',
    'tier.E': 'Very weak',

    errorTitle: 'WebGL not supported',
    errorText: 'Your browser or device does not currently have WebGL hardware acceleration enabled, so Volume Shader BM cannot run.',

    'badge.light': 'LIGHT',
    'badge.high': 'HIGH',
    'badge.bm': 'EXTREME',
    'badge.ultra': 'DESTROYER',
    'badge.limit': 'LIMIT',
    'badge.custom': 'CUSTOM',

    'short.light': 'Light',
    'short.high': 'High',
    'short.bm': 'BM',
    'short.ultra': 'Ultra',
    'short.limit': 'Limit',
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
    presetLimit: '触及极限',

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

    limitModalTitle: '触及极限模式警告',
    limitModalBody: '此模式会将所有参数拉到滑块最大值，并迫使 GPU 满负荷运行。可能导致严重卡顿、画面冻结、浏览器无响应、发热和电量快速消耗，在手机或低配电脑上尤其明显。如果页面卡死，请关闭标签页或重新加载。',
    limitSpecs: '缩放 {scale}× • {steps} 步 • {iter} 次迭代 • AO + SSAA 4×',
    limitRes: '渲染分辨率：{w} × {h}（{mp} MP）',
    limitModalConfirmText: '确定要<strong>触及极限</strong>吗？',

    metaTier: '等级',
    tierOpenTitle: '查看基准评分等级 (Tier)',
    tierScaleBtn: '基准评分等级 (Tier)',
    tierModalTitle: '基准评分等级 (Tier)',
    tierYourScore: '你的得分（稳定值）',
    tierMeasuring: '测量中...',
    tierYou: '◀ 你',
    tierNote: '得分 = 百万像素 × 着色器负载系数 × FPS。等级按最近约 3 秒的得分中位数计算，FPS 波动时不会频繁跳变。',
    tierCapNote: 'FPS 很高（≥ {fps}），可能已触及屏幕刷新率上限，得分被限制。请提高 GPU 负载以获得更准确的结果。',
    tierClose: '关闭',
    'tier.S': '顶级',
    'tier.A': '极强',
    'tier.B': '强',
    'tier.C': '中等',
    'tier.D': '较弱',
    'tier.E': '很弱',

    errorTitle: '不支持 WebGL',
    errorText: '您的浏览器或设备尚未启用 WebGL 硬件加速，无法运行 Volume Shader BM。',

    'badge.light': '轻量',
    'badge.high': '高',
    'badge.bm': '极重',
    'badge.ultra': '毁灭',
    'badge.limit': '极限',
    'badge.custom': '自定义',

    'short.light': '轻量',
    'short.high': '高',
    'short.bm': 'BM',
    'short.ultra': '毁灭',
    'short.limit': '极限',
    'short.custom': '自定义'
  }
};
