(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.PcccTools = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function parseNonNegNumber(raw, fallback) {
    const def = Number.isFinite(Number(fallback)) ? Math.max(0, Number(fallback)) : 0;
    if (raw === null || raw === undefined) return def;
    if (typeof raw === 'string' && raw.trim() === '') return def;
    const n = Number(raw);
    if (!Number.isFinite(n)) return def;
    return n < 0 ? 0 : n;
  }

  function validateVnPhone(raw) {
    const cleaned = String(raw ?? '').trim().replace(/[\s.\-()]/g, '');
    if (!cleaned) return { ok: false, normalized: '', formatted: '' };
    let normalized = '';
    if (/^0[35789]\d{8}$/.test(cleaned) || /^02\d{8,9}$/.test(cleaned)) {
      normalized = cleaned;
    } else {
      const intl = cleaned.match(/^(?:\+?84)([35789]\d{8}|2\d{8,9})$/);
      if (intl) normalized = '0' + intl[1];
    }
    if (!normalized) return { ok: false, normalized: '', formatted: '' };
    let formatted = normalized;
    if (normalized.length === 10) {
      formatted = normalized.slice(0, 4) + '.' + normalized.slice(4, 7) + '.' + normalized.slice(7);
    } else if (normalized.length === 11) {
      formatted = normalized.slice(0, 4) + '.' + normalized.slice(4, 7) + '.' + normalized.slice(7);
    }
    return { ok: true, normalized, formatted };
  }

  const OCC_DATABASE = {
    chungcu: {
      name: 'Nhà chung cư, nhà ở nhiều căn hộ',
      thamDuyet: (floors, height, area, vol, basements) => {
        if (height >= 28 || floors >= 7 || vol >= 5000 || basements >= 1) {
          return { required: true, note: 'Bắt buộc thẩm định thiết kế (NĐ 105/2025/NĐ-CP Phụ lục III: Nhà ở ≥ 7 tầng hoặc V ≥ 5.000 m³ hoặc có từ 1 tầng hầm).' };
        }
        return { required: false, note: 'Thuộc diện quản lý cơ sở nhưng không bắt buộc thẩm định thiết kế theo Phụ lục III NĐ 105/2025.' };
      },
      baoChay: (floors, height, area, vol, basements) => {
        if (height >= 28 || floors >= 5 || vol >= 3000 || basements >= 1) {
          return { type: 'BẮT BUỘC TOÀN BỘ', badge: 'bg-red-100 text-red-700', note: 'QCVN 10:2025 Phụ lục A: Báo cháy tự động toàn công trình, liên động chuông còi báo động.' };
        }
        return { type: 'BÁO KHÓI ĐỘC LẬP', badge: 'bg-amber-100 text-amber-800', note: 'Trang bị đầu báo khói độc lập không dây từng phòng theo TCVN 3890.' };
      },
      sprinkler: (floors, height, area, vol, basements) => {
        if (height >= 28 || basements >= 1 || (floors >= 5 && area >= 1000)) {
          return { required: true, note: 'QCVN 10:2025 Phụ lục B: Bắt buộc chữa cháy tự động Sprinkler toàn bộ các tầng và tầng hầm.' };
        }
        return { required: false, note: 'Chưa thuộc diện bắt buộc lắp sprinkler tự động toàn nhà.' };
      },
      hongNuoc: (floors, height, area, vol) => {
        if (height >= 15 || floors >= 5 || vol >= 2500) {
          return 'Bắt buộc: 01 - 02 họng nước vách tường D50 (2 x 2.5 L/s) theo QCVN 06:2022 Bảng 11';
        }
        return 'Khuyến khích trang bị tủ cuộn vòi D50';
      },
    },
    khachsan: {
      name: 'Khách sạn, nhà nghỉ, nhà khách',
      thamDuyet: (floors, height, area, vol, basements) => {
        if (height >= 15 || floors >= 5 || vol >= 1500 || basements >= 1) {
          return { required: true, note: 'Bắt buộc thẩm định thiết kế (NĐ 105/2025 Phụ lục III: Cơ sở lưu trú ≥ 5 tầng hoặc V ≥ 1.500 m³).' };
        }
        return { required: false, note: 'Cơ sở quy mô nhỏ dưới ngưỡng Phụ lục III NĐ 105/2025.' };
      },
      baoChay: (floors, height, area, vol, basements) => {
        if (floors >= 3 || vol >= 1000 || basements >= 1) {
          return { type: 'BẮT BUỘC TOÀN BỘ', badge: 'bg-red-100 text-red-700', note: 'QCVN 10:2025 Phụ lục A: Hệ thống báo cháy tự động địa chỉ/thường.' };
        }
        return { type: 'BÁO KHÓI ĐỘC LẬP', badge: 'bg-amber-100 text-amber-800', note: 'Báo khói tại phòng ngủ và hành lang thoát nạn.' };
      },
      sprinkler: (floors, height, area, vol, basements) => {
        if (height >= 25 || floors >= 5 || area >= 1000 || basements >= 1) {
          return { required: true, note: 'QCVN 10:2025 Phụ lục B: Bắt buộc Sprinkler tự động.' };
        }
        return { required: false, note: 'Chưa bắt buộc hệ thống Sprinkler tự động.' };
      },
      hongNuoc: () => 'Bắt buộc: Họng nước trong nhà 2 x 2.5 L/s theo QCVN 06:2022 Bảng 11',
    },
    karaoke: {
      name: 'Karaoke, vũ trường, quán bar',
      thamDuyet: () => ({ required: true, note: 'BẮT BUỘC 100% THẨM ĐỊNH THIẾT KẾ: Cơ sở kinh doanh dịch vụ karaoke, vũ trường thuộc mọi quy mô theo NĐ 105/2025.' }),
      baoChay: () => ({ type: 'BẮT BUỘC LIÊN ĐỘNG', badge: 'bg-red-100 text-red-700', note: 'Báo cháy tự động liên động ngắt hệ thống âm thanh, ánh sáng theo QCVN 10:2025.' }),
      sprinkler: () => ({ required: true, note: 'Bắt buộc Sprinkler dập cháy tự động từng phòng và hành lang.' }),
      hongNuoc: () => 'Bắt buộc: 02 họng nước chữa cháy vách tường D50',
    },
    vanphong: {
      name: 'Trụ sở cơ quan, nhà làm việc, văn phòng',
      thamDuyet: (floors, height, area, vol, basements) => {
        if (height >= 28 || floors >= 7 || vol >= 5000 || basements >= 1) {
          return { required: true, note: 'Bắt buộc thẩm định thiết kế (NĐ 105/2025 Phụ lục III: Nhà làm việc ≥ 7 tầng hoặc V ≥ 5.000 m³).' };
        }
        return { required: false, note: 'Không thuộc diện bắt buộc thẩm định thiết kế.' };
      },
      baoChay: (floors, height, area, vol, basements) => {
        if (floors >= 5 || vol >= 3000 || basements >= 1) {
          return { type: 'BẮT BUỘC TOÀN BỘ', badge: 'bg-red-100 text-red-700', note: 'QCVN 10:2025 Phụ lục A: Báo cháy tự động.' };
        }
        return { type: 'BÁO KHÓI ĐỘC LẬP', badge: 'bg-amber-100 text-amber-800', note: 'Báo khói tại phòng làm việc và hành lang.' };
      },
      sprinkler: (floors, height, area, vol, basements) => {
        if (height >= 28 || basements >= 1) {
          return { required: true, note: 'QCVN 10:2025 Phụ lục B: Bắt buộc Sprinkler tự động.' };
        }
        return { required: false, note: 'Chưa bắt buộc sprinkler tự động toàn nhà.' };
      },
      hongNuoc: (floors, height, area, vol) => {
        if (floors >= 5 || vol >= 2500) return 'Bắt buộc: Họng nước trong nhà 1 - 2 tia (2.5 L/s)';
        return 'Khuyến khích trang bị tủ vòi chữa cháy';
      },
    },
    tttm: {
      name: 'Trung tâm thương mại, siêu thị, chợ',
      thamDuyet: (floors, height, area, vol, basements) => {
        if (floors >= 3 || vol >= 1500 || area >= 500 || basements >= 1) {
          return { required: true, note: 'Bắt buộc thẩm định thiết kế theo NĐ 105/2025.' };
        }
        return { required: false, note: 'Cửa hàng nhỏ lẻ không thuộc diện bắt buộc thẩm định.' };
      },
      baoChay: () => ({ type: 'BẮT BUỘC TOÀN BỘ', badge: 'bg-red-100 text-red-700', note: 'QCVN 10:2025: Báo cháy tự động.' }),
      sprinkler: (floors, height, area, vol, basements) => {
        if (area >= 500 || floors >= 3 || basements >= 1) {
          return { required: true, note: 'QCVN 10:2025: Bắt buộc Sprinkler tự động.' };
        }
        return { required: false, note: 'Chưa bắt buộc sprinkler.' };
      },
      hongNuoc: () => 'Bắt buộc: Họng nước chữa cháy trong nhà (2 x 2.5 L/s)',
    },
    benhvien: {
      name: 'Bệnh viện, phòng khám, cơ sở y tế',
      thamDuyet: () => ({ required: true, note: 'Bắt buộc thẩm định thiết kế: Cơ sở khám chữa bệnh có giường bệnh hoặc ≥ 3 tầng (NĐ 105/2025).' }),
      baoChay: () => ({ type: 'BẮT BUỘC ĐỊA CHỈ', badge: 'bg-red-100 text-red-700', note: 'Hệ thống báo cháy địa chỉ chính xác phòng bệnh.' }),
      sprinkler: (f, h, a, v, b) => {
        const required = (h >= 15 || f >= 3 || b >= 1);
        return {
          required,
          note: required
            ? 'QCVN 10:2025: Bắt buộc lắp đặt Sprinkler tự động cho công trình ≥ 3 tầng, cao ≥ 15 m hoặc có tầng hầm.'
            : 'Dưới ngưỡng bắt buộc Sprinkler tự động (< 3 tầng, < 15 m, không tầng hầm); khuyến khích lắp tại kho dược/kỹ thuật.',
        };
      },
      hongNuoc: () => 'Bắt buộc: Họng nước trong nhà 2 tia x 2.5 L/s',
    },
    truonghoc: {
      name: 'Trường học, cơ sở giáo dục, mầm non',
      thamDuyet: (f, h, a, v) => {
        const required = (f >= 3 || v >= 3000);
        return {
          required,
          note: required
            ? 'Bắt buộc thẩm định thiết kế: Trường học ≥ 3 tầng hoặc khối tích ≥ 3.000 m³ (NĐ 105/2025).'
            : 'Chưa thuộc diện bắt buộc thẩm định thiết kế (< 3 tầng và V < 3.000 m³ theo NĐ 105/2025).',
        };
      },
      baoChay: (f) => ({ type: f >= 3 ? 'BẮT BUỘC' : 'BÁO KHÓI ĐỘC LẬP', badge: f >= 3 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800', note: 'Báo cháy hành lang và phòng chức năng.' }),
      sprinkler: () => ({ required: false, note: 'Theo diện tích phòng thí nghiệm / thư viện chuyên biệt.' }),
      hongNuoc: () => 'Họng nước trong nhà theo quy mô',
    },
    nhaxuong: {
      name: 'Nhà xưởng sản xuất công nghiệp',
      thamDuyet: (f, h, a, v) => {
        const required = (a >= 1000 || v >= 5000);
        return {
          required,
          note: required
            ? 'Bắt buộc thẩm định thiết kế: Nhà xưởng hạng C/D diện tích ≥ 1.000 m² hoặc V ≥ 5.000 m³ (NĐ 105/2025).'
            : 'Dưới ngưỡng bắt buộc thẩm định thiết kế (< 1.000 m² và V < 5.000 m³); vẫn phải đảm bảo điều kiện an toàn PCCC cơ sở.',
        };
      },
      baoChay: () => ({ type: 'BẮT BUỘC TOÀN XƯỞNG', badge: 'bg-red-100 text-red-700', note: 'Báo cháy beam quang hồng ngoại hoặc đầu báo nhiệt/khói.' }),
      sprinkler: (f, h, a) => {
        const required = (a >= 1000);
        return {
          required,
          note: required
            ? 'Sprinkler tự động bắt buộc cho nhà xưởng hạng C diện tích ≥ 1.000 m² theo QCVN 10:2025.'
            : 'Dưới ngưỡng bắt buộc Sprinkler tự động toàn xưởng (< 1.000 m²); xem xét bố trí theo nguy cơ cháy công nghệ.',
        };
      },
      hongNuoc: () => 'Bắt buộc: Họng nước vách tường D50/D65 (2 x 5 L/s) & Trụ ngoài nhà',
    },
    khohang: {
      name: 'Kho hàng hóa, logistics',
      thamDuyet: (f, h, a, v) => {
        const required = (a >= 1000 || v >= 3000);
        return {
          required,
          note: required
            ? 'Bắt buộc thẩm định thiết kế: Kho hàng hóa cháy được ≥ 1.000 m² hoặc V ≥ 3.000 m³ (NĐ 105/2025).'
            : 'Dưới ngưỡng bắt buộc thẩm định thiết kế (< 1.000 m² và V < 3.000 m³); cần trang bị phương tiện PCCC theo quy định cơ sở.',
        };
      },
      baoChay: () => ({ type: 'BẮT BUỘC', badge: 'bg-red-100 text-red-700', note: 'Báo cháy tự động toàn kho.' }),
      sprinkler: (f, h, a) => {
        const required = (a >= 500);
        return {
          required,
          note: required
            ? 'Bắt buộc Sprinkler tự động cho kho ≥ 500 m²; kho kệ cao > 5.5m áp dụng TCVN 14496:2025.'
            : 'Chưa bắt buộc Sprinkler tự động (< 500 m²); khuyến khích trang bị khi lưu trữ hàng dễ cháy.',
        };
      },
      hongNuoc: () => 'Bắt buộc: Họng nước trong nhà + Cấp nước ngoài nhà',
    },
    gara: {
      name: 'Nhà để xe, gara ô tô',
      thamDuyet: (f, h, a, v, b) => {
        const required = (b >= 1 || f >= 2 || a >= 500);
        return {
          required,
          note: required
            ? 'Bắt buộc thẩm định thiết kế PCCC theo NĐ 105/2025 (có tầng hầm, ≥ 2 tầng hoặc diện tích ≥ 500 m²).'
            : 'Dưới ngưỡng bắt buộc thẩm định thiết kế (không tầng hầm, 1 tầng và < 500 m²); vẫn cần trang bị bình chữa cháy và lối thoát nạn.',
        };
      },
      baoChay: () => ({ type: 'BẮT BUỘC', badge: 'bg-red-100 text-red-700', note: 'Báo cháy đầu báo nhiệt/khói.' }),
      sprinkler: () => ({ required: true, note: 'Bắt buộc Sprinkler tự động hoặc hệ bọt dập xăng dầu.' }),
      hongNuoc: () => 'Bắt buộc: Họng nước D50 (2 x 2.5 L/s)',
    },
  };

  function evaluatePcccScreener(input) {
    const inp = input && typeof input === 'object' ? input : {};
    const occKey = String(inp.occKey || '');
    if (!Object.prototype.hasOwnProperty.call(OCC_DATABASE, occKey)) return null;
    const occData = OCC_DATABASE[occKey];
    const floors = Math.max(1, Math.round(parseNonNegNumber(inp.floors, 1)));
    const basements = Math.max(0, Math.round(parseNonNegNumber(inp.basements, 0)));
    const height = Math.max(1, parseNonNegNumber(inp.height, 15));
    const totalArea = Math.max(1, parseNonNegNumber(inp.totalArea, 500));
    const volume = Math.max(1, parseNonNegNumber(inp.volume, 1500));

    return {
      occKey,
      name: occData.name,
      thamDuyet: occData.thamDuyet(floors, height, totalArea, volume, basements),
      baoChay: occData.baoChay(floors, height, totalArea, volume, basements),
      sprinkler: occData.sprinkler(floors, height, totalArea, volume, basements),
      hongNuoc: occData.hongNuoc(floors, height, totalArea, volume, basements),
      extinguishers: {
        abc4kg: Math.max(2, Math.ceil(totalArea / 60)),
        co2_3kg: Math.max(1, Math.ceil(totalArea / 150)),
      },
    };
  }

  function calculateWaterTank(input) {
    const inp = input && typeof input === 'object' ? input : {};
    const tia = Math.round(parseNonNegNumber(inp.tia, 2));
    const qTia = parseNonNegNumber(inp.qTia, 2.5);
    const tTn = parseNonNegNumber(inp.tTn, 60);
    const qSp = parseNonNegNumber(inp.qSp, 30);
    const tSp = parseNonNegNumber(inp.tSp, 60);
    const qNn = parseNonNegNumber(inp.qNn, 15);
    const tNn = parseNonNegNumber(inp.tNn, 3);

    const vTn = (tia * qTia * tTn * 60) / 1000;
    const vSp = (qSp * tSp * 60) / 1000;
    const vNn = (qNn * tNn * 3600) / 1000;
    const vTong = vTn + vSp + vNn;
    return { vTn, vSp, vNn, vTong, liters: vTong * 1000 };
  }

  const GAS_FACTORS = {
    fm200: { density: 0.627, bottle: 'bình FM200 70L' },
    co2: { density: 0.70, bottle: 'cụm 2 bình CO2 45kg' },
    solkhi: { density: 0.10, bottle: 'cụm máy Sol-khí Aerosol 7.5kg' },
    novec: { density: 0.785, bottle: 'bình Novec 1230 80L' },
  };

  function calculateGasSuppression(input) {
    const inp = input && typeof input === 'object' ? input : {};
    const rawType = String(inp.type || 'fm200');
    const type = Object.prototype.hasOwnProperty.call(GAS_FACTORS, rawType) ? rawType : 'fm200';
    const length = parseNonNegNumber(inp.length, 6);
    const width = parseNonNegNumber(inp.width, 4);
    const height = parseNonNegNumber(inp.height, 3);
    const volume = length * width * height;
    const factor = GAS_FACTORS[type];
    const mass = volume * factor.density;
    const bottles = mass > 0 ? Math.max(1, Math.ceil(mass / (factor.density * 60))) : 0;
    return { type, volume, mass, bottles, bottleLabel: factor.bottle };
  }

  const ESTIMATOR_RULES = {
    house: {
      title: 'Gói An Toàn Nhà Phố / Chung Cư',
      calculate: (area, floors) => {
        const abc4kg = Math.max(1, Math.ceil(area / 60)) * floors;
        const smokeAlarms = Math.max(1, Math.ceil(area / 70)) * floors;
        const masks = Math.max(2, floors * 2);
        return [
          { id: 'mfzl4', name: 'Bình Bột Chữa Cháy ABC 4kg MFZL4', qty: abc4kg, price: 280000 },
          { id: 'smoke_sensor', name: 'Đầu Báo Khói Độc Lập Không Dây', qty: smokeAlarms, price: 245000 },
          { id: 'mask_tzl30', name: 'Mặt Nạ Phòng Độc Lọc Khói TZL30', qty: masks, price: 135000 },
        ];
      },
    },
    office: {
      title: 'Gói Chuẩn Văn Phòng & Cửa Hàng',
      calculate: (area, floors) => {
        const abc4kg = Math.max(1, Math.ceil(area / 50)) * floors;
        const co2 = Math.max(1, Math.ceil(area / 100)) * floors;
        const smokeAlarms = Math.max(1, Math.ceil(area / 60)) * floors;
        return [
          { id: 'mfzl4', name: 'Bình Bột Chữa Cháy ABC 4kg MFZL4', qty: abc4kg, price: 280000 },
          { id: 'mt3', name: 'Bình Khí Chữa Cháy CO2 3kg MT3', qty: co2, price: 390000 },
          { id: 'smoke_sensor', name: 'Đầu Báo Khói Độc Lập', qty: smokeAlarms, price: 245000 },
        ];
      },
    },
    restaurant: {
      title: 'Gói Nhà Hàng & Bếp Ăn Khách Sạn',
      calculate: (area, floors) => {
        const abc4kg = Math.max(2, Math.ceil(area / 50)) * floors;
        const co2 = Math.max(2, Math.ceil(area / 80)) * floors;
        const masks = Math.max(4, floors * 2);
        return [
          { id: 'mfzl4', name: 'Bình Bột Chữa Cháy ABC 4kg MFZL4', qty: abc4kg, price: 280000 },
          { id: 'mt3', name: 'Bình Khí Chữa Cháy CO2 3kg MT3', qty: co2, price: 390000 },
          { id: 'mask_tzl30', name: 'Mặt Nạ Thoát Hiểm TZL30', qty: masks, price: 135000 },
        ];
      },
    },
    factory: {
      title: 'Gói Nhà Xưởng & Kho Hàng Tiêu Chuẩn',
      calculate: (area, floors) => {
        const abc4kg = Math.max(4, Math.ceil(area / 40)) * floors;
        const co2 = Math.max(2, Math.ceil(area / 100)) * floors;
        const cabinet = Math.max(2, Math.ceil(area / 150)) * floors;
        const hose = Math.max(1, Math.ceil(area / 200)) * floors;
        return [
          { id: 'mfzl4', name: 'Bình Bột Chữa Cháy ABC 4kg MFZL4', qty: abc4kg, price: 280000 },
          { id: 'mt3', name: 'Bình Khí Chữa Cháy CO2 3kg MT3', qty: co2, price: 390000 },
          { id: 'cabinet', name: 'Tủ Đựng Thiết Bị PCCC Trong Nhà', qty: cabinet, price: 320000 },
          { id: 'hose_d50', name: 'Cuộn Vòi Chữa Cháy D50 Kèm Khớp Nối', qty: hose, price: 520000 },
        ];
      },
    },
  };

  function calculateEstimator(type, area, floors) {
    const key = Object.prototype.hasOwnProperty.call(ESTIMATOR_RULES, String(type || '')) ? String(type) : 'house';
    const safeArea = Math.max(1, parseNonNegNumber(area, 80));
    const safeFloors = Math.max(1, Math.round(parseNonNegNumber(floors, 1)));
    const rule = ESTIMATOR_RULES[key];
    const items = rule.calculate(safeArea, safeFloors);
    const total = items.reduce((sum, item) => sum + item.qty * item.price, 0);
    return { title: rule.title, items, total };
  }

  function sanitizeCartItem(item) {
    if (!item || typeof item !== 'object') return null;
    const id = typeof item.id === 'string' ? item.id.trim().slice(0, 64) : '';
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 160) : '';
    const price = Number(item.price);
    const qty = Math.min(999, Math.round(Number(item.qty)));
    if (!id || !name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(qty) || qty <= 0) {
      return null;
    }
    return { id, name, price: Math.round(price), qty };
  }

  function sanitizeCart(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Map();
    for (const entry of raw) {
      const clean = sanitizeCartItem(entry);
      if (!clean) continue;
      if (seen.has(clean.id)) {
        const idx = seen.get(clean.id);
        out[idx] = { ...out[idx], qty: Math.min(999, out[idx].qty + clean.qty) };
      } else {
        if (out.length >= 50) break;
        seen.set(clean.id, out.length);
        out.push(clean);
      }
    }
    return out;
  }

  function upsertCart(cart, product) {
    const base = sanitizeCart(cart);
    const item = sanitizeCartItem({ ...product, qty: product && product.qty != null ? product.qty : 1 });
    if (!item) return base;
    const idx = base.findIndex(x => x.id === item.id);
    if (idx >= 0) {
      return base.map((x, i) => i === idx ? { ...x, qty: Math.min(999, x.qty + item.qty) } : x);
    }
    if (base.length >= 50) return base;
    return base.concat([item]);
  }

  function updateCartItemQty(cart, id, delta) {
    const base = sanitizeCart(cart);
    const targetId = typeof id === 'string' ? id.trim() : '';
    const step = Number(delta);
    if (!targetId || !Number.isFinite(step) || step === 0) return base;
    return base
      .map(item => item.id === targetId ? { ...item, qty: Math.min(999, item.qty + Math.round(step)) } : item)
      .filter(item => item.qty > 0);
  }

  function summarizeCart(cart) {
    const base = sanitizeCart(cart);
    return base.reduce(
      (acc, item) => ({
        totalItems: acc.totalItems + item.qty,
        totalPrice: acc.totalPrice + item.price * item.qty,
      }),
      { totalItems: 0, totalPrice: 0 }
    );
  }

  function buildOrderSummaryText(cart, phone, address) {
    const base = sanitizeCart(cart);
    const summary = summarizeCart(base);
    const lines = [
      'ĐƠN HÀNG THIẾT BỊ PCCC24',
      `SĐT liên hệ: ${String(phone || '').trim()}`,
    ];
    if (String(address || '').trim()) {
      lines.push(`Địa chỉ giao: ${String(address).trim()}`);
    }
    lines.push('Danh sách thiết bị:');
    for (const item of base) {
      lines.push(`- ${item.name} x${item.qty} = ${(item.price * item.qty).toLocaleString('vi-VN')} đ`);
    }
    lines.push(`Tạm tính: ${summary.totalPrice.toLocaleString('vi-VN')} đ`);
    return lines.join('\n');
  }

  function buildLeadSummaryText(input) {
    const inp = input && typeof input === 'object' ? input : {};
    const lines = [
      'YÊU CẦU TƯ VẤN / KHẢO SÁT PCCC',
      `Khách hàng: ${String(inp.name || '').trim()}`,
      `SĐT: ${String(inp.phone || '').trim()}`,
    ];
    if (String(inp.type || '').trim()) lines.push(`Loại công trình: ${String(inp.type).trim()}`);
    if (String(inp.need || '').trim()) lines.push(`Nhu cầu: ${String(inp.need).trim()}`);
    if (String(inp.address || '').trim()) lines.push(`Địa chỉ / khu vực: ${String(inp.address).trim()}`);
    if (String(inp.note || '').trim()) lines.push(`Ghi chú: ${String(inp.note).trim()}`);
    return lines.join('\n');
  }

  return {
    escHtml,
    parseNonNegNumber,
    validateVnPhone,
    OCC_DATABASE,
    evaluatePcccScreener,
    calculateWaterTank,
    calculateGasSuppression,
    calculateEstimator,
    sanitizeCart,
    upsertCart,
    updateCartItemQty,
    summarizeCart,
    buildOrderSummaryText,
    buildLeadSummaryText,
  };
}));
