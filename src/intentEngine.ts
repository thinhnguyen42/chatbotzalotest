import { removeVietnameseDiacritics, normalizeTelexTypos, splitUnspacedWords } from "./utils/textUtils";

export type IntentType = "EMERGENCY" | "REPORT_ISSUE" | "NOISE_COMPLAINT" | "BILLING" | "ADMIN_REQUEST" | "GATE_ACCESS" | "GENERAL_FAQ";

export interface QuickReplyButton {
    title: string;
    payload: string;
}

export type GateDoorType = "CUA_TO" | "CUA_NHO" | "GARA" | "CUA_SANH" | "ROOM" | "UNSPECIFIED";
export type GateDirection = "IN" | "OUT" | "UNSPECIFIED";
export type GateAccessTarget = "ROOM" | "GATE" | "SHIPPER";

export interface IntentResult {
    intent: IntentType;
    roomNumber?: string;
    deviceType?: string;
    urgencyLevel: "HIGH" | "MEDIUM" | "LOW";
    summary: string;
    recommendedButtons: QuickReplyButton[];
    preferredTime?: string;
    phone?: string;
    gateTarget?: GateAccessTarget;
    doorType?: GateDoorType;
    direction?: GateDirection;
    needsForgotCardConfirmation?: boolean;
}

const DEFAULT_BUTTONS: QuickReplyButton[] = [
    { title: "📍 Địa chỉ", payload: "Địa chỉ" },
    { title: "💰 Chi phí", payload: "Chi phí" },
    { title: "📜 Nội quy", payload: "Nội quy nhà" },
    { title: "🔧 Báo sự cố", payload: "Báo sự cố" },
    { title: "📞 Hotline", payload: "Liên hệ" },
];

// Danh sách các thiết bị cụ thể.
const DEVICE_PATTERNS: Array<{ type: string; regex: RegExp }> = [
    { type: "bóng đèn / điện", regex: /\b(den|bong den|cong tac|o dien|mat dien|chap dien|chay den|den sang|den hong)\b/i },
    { type: "máy lạnh / điều hòa", regex: /\b(dieu hoa|may lanh)\b/i },
    { type: "vòi nước / bồn cầu", regex: /\b(voi nuoc|voi hoa sen|voi rua|ro ri|chay nuoc|mat nuoc|bon cau|tac cong|duong nuoc)\b/i },
    { type: "khóa cửa / thẻ từ", regex: /\b(khoa cua|o khoa|the tu|van tay)\b/i },
    { type: "tủ lạnh", regex: /\b(tu lanh)\b/i },
    { type: "máy giặt", regex: /\b(may giat)\b/i },
    { type: "bếp / bình nóng lạnh", regex: /\b(bep|binh nong lanh|binh nuoc nong)\b/i },
];

const EXPLICIT_GATE_ACCESS_REGEX =
    /\b(mo cong|mo cua|mo phong|quen the|quen the tu|vao nha|vao phong|lay passcode|xin passcode|tao passcode|cap passcode|lay ma cua|ma cua|ma mo cua|ma vao cua|ma so cua|ma so mo cua|ma so vao cua|passcode|password|pass cua|pass mo cua|pass vao cua|pass cong|pass mo cong|pass vao cong|pass nha|pass khoa|mat khau|mat khau cua|mat khau mo cua|mat khau vao cua|mat ma|ma pin|pin cua|pin mo cua|pin vao cua|xin pass|cho pass|tao pass|cap pass|xin ma pin|cho ma pin|lay ma pin|tao ma pin|cap ma pin|xin mk|cho mk|lay mk|tao mk|cap mk|mk cua|mk mo cua|mk vao cua|mk cong|lay pass|xin mat khau|cho mat khau|lay mat khau|cho tui mat khau|cho em mat khau|password cong|mat khau cong|mat ma cong|cho nguoi than|nguoi nha vao|muon vao|ban vao choi|shipper|ship hang|giao hang|ship do|nhan hang|don hang|vao gara|mo gara|quen pass|cua to|cua nho|cua gara|cua sanh|mo sanh|vao sanh|pass sanh|ma sanh|cua phong|cua lab|phong lab|chieu vao|chieu ra|chon cua khac|cua khac|doi cua|chon cua|mo cua khac|mo them cua)\b/i;

const FORGOT_OR_LOST_ACCESS_MEANS_REGEX =
    /\b(?:(?:de|bo|lo|bi|lam|danh)\s+)?(?:quen|mat|rot|roi)\s+(?:(?:mat|mang|dem|cam|lay)\s+)?(?:theo\s+)?(?:(?:cai|chiec|bo|tam|cuc)\s+)?(?:(?:chia\s+)?khoa(?!\s+(?:xe|tu lanh|vali|hoc))\b|the\s+(?:tu|phong|cua|ra vao|mo cua|vao cua)\b|the(?!\s+(?:nao|nay|kia|day|a|nhi|nha|ngan hang|atm|cccd|cmnd|can cuoc|bhyt|sinh vien|bao hiem|tin dung))\b)/i;

const NO_ACCESS_MEANS_REGEX =
    /\b(?:khong|ko|k)\s+(?:co\s+)?(?:mang|dem|cam)\s+(?:theo\s+)?(?:(?:cai|chiec|bo|tam)\s+)?(?:(?:chia\s+)?khoa(?!\s+(?:xe|tu lanh|vali|hoc))\b|the\s+(?:tu|phong|cua|ra vao|mo cua|vao cua)\b|the(?!\s+(?:nao|nay|kia|day|a|nhi|nha|ngan hang|atm|cccd|cmnd|can cuoc|bhyt|sinh vien|bao hiem|tin dung))\b)/i;

const LEFT_ACCESS_MEANS_IN_ROOM_REGEX =
    /\b(?:de|bo)\s+(?:lai\s+)?(?:(?:cai|chiec|bo|tam)\s+)?(?:(?:chia\s+)?khoa(?!\s+(?:xe|tu lanh|vali|hoc))\b|the(?:\s+(?:tu|phong|cua|ra vao|mo cua))?(?!\s+(?:nao|nay|kia|day|a|nhi|nha|ngan hang|atm|cccd|cmnd|can cuoc|bhyt|sinh vien|bao hiem|tin dung))\b)\s+(?:o\s+)?(?:trong\s+phong|o\s+phong|trong\s+nha|o\s+nha|o\s+cong\s+ty|o\s+cty)\b/i;

const FORGOT_ACCESS_CODE_REGEX =
    /\b(?:lo\s+)?quen\s+(?:mat\s+)?(?:ma(?:\s+so)?(?:\s+(?:mo|vao))?\s+(?:cua|cong|phong|nha|sanh|gara|khoa)|ma\s+so|ma\s+pin|pin|passcode|password|pass|mat\s+khau|mat\s+ma|mk)\b/i;

const REQUEST_ACCESS_CODE_REGEX =
    /\b(?:xin|lay|tao|cap|cho|gui|can|muon|nho)\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot|xin|lay|tao|cap)\s+){0,3}(?:ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong|phong|sanh|gara|nha)|ma\s+pin|pin\s+(?:mo|vao)\s+(?:cua|cong)|passcode|password|pass|mat\s+khau|mat\s+ma|mk)\b/i;

const DIRECT_PASSCODE_OR_REASON_REGEX =
    /\b(passcode|chon cua khac|cua khac|doi cua|chon cua|mo cua khac|mo them cua|cho nguoi than|nguoi nha vao|ban vao choi|tao\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot)\s+){0,3}(?:ma|pin|pass|mat khau|mat ma|mk)|cap\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot)\s+){0,3}(?:ma|pin|pass|mat khau|mat ma|mk))\b/i;

const GENERIC_DOOR_CODE_QUERY_REGEX =
    /\b(pass\s*(?:mo|vao)?\s*(?:cua|cong|nha|khoa)|password\s*(?:mo|vao)?\s*(?:cua|cong|nha|khoa)|mat\s+khau\s*(?:mo|vao)?\s*(?:cua|cong|nha|khoa)|mat\s+ma\s*(?:mo|vao)?\s*(?:cua|cong|nha|khoa)|mk\s*(?:mo|vao)?\s*(?:cua|cong|nha|khoa)|ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong|khoa)|pin\s*(?:mo|vao)?\s*(?:cua|cong|khoa)|ma\s+pin|xin\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot)\s+){0,3}(?:pass|password|mat\s+khau|mat\s+ma|mk|ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong)?)|lay\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot)\s+){0,3}(?:pass|password|mat\s+khau|mat\s+ma|mk|ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong)?)|cho\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot|xin|lay)\s+){0,3}(?:pass|password|mat\s+khau|mat\s+ma|mk|ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong)?)|gui\s+(?:(?:minh|em|toi|tui|anh|chi|giup|ho|dum|lai|them|moi|1|mot)\s+){0,3}(?:pass|password|mat\s+khau|mat\s+ma|mk|ma(?:\s+so)?(?:\s+(?:mo|vao))?\s*(?:cua|cong)?))\b/i;

function shouldConfirmForgotCard(text: string, normText: string, doorType: GateDoorType): boolean {
    if (doorType !== "UNSPECIFIED") return false;

    const rawLower = normalizeDashes((text || "").toLowerCase());
    const rawNormText = removeVietnameseDiacritics(splitUnspacedWords(rawLower));
    const candidates = normText && normText !== rawNormText ? [rawNormText, normText] : [rawNormText];

    const hasForgotOrLostReason = candidates.some(
        (c) =>
            FORGOT_OR_LOST_ACCESS_MEANS_REGEX.test(c) ||
            NO_ACCESS_MEANS_REGEX.test(c) ||
            LEFT_ACCESS_MEANS_IN_ROOM_REGEX.test(c) ||
            FORGOT_ACCESS_CODE_REGEX.test(c) ||
            /\b(quen\s+the|quen\s+the\s+tu|quen\s+pass|quen\s+khoa|mat\s+the|mat\s+khoa)\b/i.test(c)
    );
    if (hasForgotOrLostReason) return false;

    if (candidates.some((c) => DIRECT_PASSCODE_OR_REASON_REGEX.test(c))) return false;

    return candidates.some((c) => GENERIC_DOOR_CODE_QUERY_REGEX.test(c));
}

const WIFI_DIRECT_SIGNAL_REGEX = /\b(wifi|wi[\s-]?fi|wifii+|wfi|wjfi|internet)\b/i;
const WIFI_ABBR_SIGNAL_REGEX =
    /\b(?:mat\s+khau|pass(?:word)?|pas|mk|ten|mang|ket\s+noi)\s+(?:wf|wif)\b|\b(?:wf|wif)\s+(?:phong|nha|toa\s+nha|khong|ko|k|bi|mat|loi|la\s+gi)\b|^(?:wf|wif)(?:\s+(?:a|nha|nhe|oi))?[?.!]*$/i;
const WIFI_ACCENTED_NETWORK_REGEX = /\bmạng\b/i;
const WIFI_NETWORK_CONTEXT_REGEX =
    /\b(mat\s+khau|pass(?:word)?|pas|mk|ten|ket\s+noi|khong\s+vao\s+duoc|ko\s+vao\s+duoc|vao\s+mang|internet|wifi|wi[\s-]?fi)\b/i;
const EXPLICIT_DOOR_ACCESS_SIGNAL_REGEX =
    /\b(cua|cong|gara|sanh|cua\s+phong|mo\s+phong|vao\s+phong|pass\s+phong|ma\s+phong|khoa\s+phong|mat\s+khau\s+phong|mk\s+phong|the\s+tu|chia\s+khoa|khoa\s+cua|quen\s+khoa|mat\s+khoa|quen\s+the|mat\s+the|passcode|ma\s+pin|pin\s+mo\s+cua|pin\s+vao\s+cua|shipper|giao\s+hang)\b/i;
const WIFI_CREDENTIAL_ASK_REGEX =
    /\b(mat\s+khau|pass(?:word)?|pas|mk|ten\s+(?:wifi|wi[\s-]?fi|mang)|ssid|thong\s+tin|xin\s+lai|cho\s+(?:em\s+|minh\s+|toi\s+|tui\s+|anh\s+|chi\s+)?xin)\b/i;
const EXPLICIT_TECH_REPAIR_REGEX =
    /\b(goi\s+tho|sua\s+chua|bao\s+tri|sua\s+wifi|sua\s+mang|thay\s+(?:modem|router|cuc\s+wifi)|kiem\s+tra\s+(?:modem|router|day\s+mang))\b/i;
const DOOR_HARDWARE_ISSUE_REGEX =
    /\b(hu|hong|hu hong|bi hu|bi hong|bao hu|bao hong|su co|bi ket|bi loi|loi khoa|khong quet duoc|ko quet duoc|goi tho|sua|sua chua|bao tri|het pin|yeu pin)\b/i;
const DOOR_ACCESS_CODE_OR_FORGOT_REGEX =
    /\b(pass|passcode|password|mat khau|mat ma|ma pin|pin mo cua|pin vao cua|ma cua|ma mo cua|ma vao cua|ma so|mk|quen|mat the|mat khoa|mat chia|roi the|rot the|khong mang|ko mang|shipper|giao hang|nguoi than|nguoi nha|ban vao choi)\b/i;

function normalizeDashes(str: string): string {
    return (str || "").replace(/[\u2010-\u2015\u2212]/g, "-");
}

function isWifiOnlyQuery(text: string): { isWifiOnly: boolean; isWifiCredentialAsk: boolean } {
    const rawLower = normalizeDashes((text || "").toLowerCase());
    const rawNormText = removeVietnameseDiacritics(splitUnspacedWords(rawLower));

    const hasWifiSignal =
        WIFI_DIRECT_SIGNAL_REGEX.test(rawNormText) ||
        WIFI_ABBR_SIGNAL_REGEX.test(rawNormText) ||
        (WIFI_ACCENTED_NETWORK_REGEX.test(rawLower) && WIFI_NETWORK_CONTEXT_REGEX.test(rawNormText));
    const hasExplicitDoorSignal = EXPLICIT_DOOR_ACCESS_SIGNAL_REGEX.test(rawNormText);

    const isWifiOnly = hasWifiSignal && !hasExplicitDoorSignal;
    const isWifiCredentialAsk =
        isWifiOnly &&
        WIFI_CREDENTIAL_ASK_REGEX.test(rawNormText) &&
        !EXPLICIT_TECH_REPAIR_REGEX.test(rawNormText);

    return { isWifiOnly, isWifiCredentialAsk };
}

/**
 * Kiểm tra tin nhắn có thuộc nhu cầu mở cửa / quên khóa, quên thẻ / xin cấp mã PIN (GATE_ACCESS) hay không.
 */
export function isGateAccessIntent(text: string, normText?: string): boolean {
    const rawLower = normalizeDashes((text || "").toLowerCase());
    const rawNormText = removeVietnameseDiacritics(splitUnspacedWords(rawLower));
    const cleanNormText = normText
        ? normalizeDashes(normText)
        : removeVietnameseDiacritics(splitUnspacedWords(normalizeTelexTypos(rawLower)));

    if (isWifiOnlyQuery(text).isWifiOnly) return false;

    if (DOOR_HARDWARE_ISSUE_REGEX.test(rawNormText) && !DOOR_ACCESS_CODE_OR_FORGOT_REGEX.test(rawNormText)) {
        return false;
    }

    const candidates = cleanNormText && cleanNormText !== rawNormText ? [rawNormText, cleanNormText] : [rawNormText];
    return candidates.some(
        (candidate) =>
            EXPLICIT_GATE_ACCESS_REGEX.test(candidate) ||
            FORGOT_OR_LOST_ACCESS_MEANS_REGEX.test(candidate) ||
            NO_ACCESS_MEANS_REGEX.test(candidate) ||
            LEFT_ACCESS_MEANS_IN_ROOM_REGEX.test(candidate) ||
            FORGOT_ACCESS_CODE_REGEX.test(candidate) ||
            REQUEST_ACCESS_CODE_REGEX.test(candidate)
    );
}

export function extractIntentAndEntities(text: string, currentRoom?: string): IntentResult {
    const cleanText = splitUnspacedWords(normalizeTelexTypos(text));
    const normText = removeVietnameseDiacritics(cleanText);

    // 1. Trích xuất số phòng từ câu nói (nếu có)
    let roomNumber = currentRoom;
    const roomMatch = text.match(/(?:phòng|phong|p\.?)\s*(\d{3,4})/i) || normText.match(/(?:phong|p\.?)\s*(\d{3,4})/i);
    if (roomMatch && roomMatch[1]) {
        roomNumber = roomMatch[1];
    } else if (/^\d{3,4}$/.test(text.trim())) {
        roomNumber = text.trim();
    } else if (/\b(?:phong\s*lab|cua\s*lab|lab)\b/i.test(normText)) {
        roomNumber = "601";
    }

    // 2. Trích xuất loại thiết bị bị sự cố CỤ THỂ (Khớp trên normText)
    let deviceType: string | undefined;
    for (const item of DEVICE_PATTERNS) {
        if (item.regex.test(normText) || item.regex.test(text)) {
            deviceType = item.type;
            break;
        }
    }

    // 3. Trích xuất số điện thoại (VD: 0912345678, 1234567890, SĐT 1234567890, sdt: 0987654321, 0912.345.678, +84912345678)
    let phone: string | undefined;
    const keywordPhoneMatch = text.match(/(?:sđt|sdt|dt|phone|dienthoai|so dien thoai)\s*:?\s*(\+?\d[\d\s.-]{8,14}\d)/i) || normText.match(/(?:sdt|dt|phone|dienthoai|so dien thoai)\s*:?\s*(\+?\d[\d\s.-]{8,14}\d)/i);
    if (keywordPhoneMatch && keywordPhoneMatch[1]) {
        phone = keywordPhoneMatch[1].replace(/[\s.-]/g, "");
    } else {
        const standalonePhoneMatch = text.match(/\b(0?\d{9,10})\b/);
        if (standalonePhoneMatch && standalonePhoneMatch[1]) {
            phone = standalonePhoneMatch[1];
        }
    }

    // 4. Trích xuất thời gian hỗ trợ (VD: 14h chiều nay, qua lúc 14h chiều nay, rảnh sáng mai 9h, qua lúc nào cũng được)
    let preferredTime: string | undefined;
    const timeMatch = text.match(/(?:qua lúc|qua kiểm tra|qua|rảnh|hỗ trợ|thời gian)\s+([^,.\n]+)/i) || text.match(/\b(\d{1,2}h(?:\d{2})?\s*(?:chiều|sáng|tối)?(?:\s*nay|\s*mai)?|sáng mai|chiều nay|tối nay|ngày mai|lúc nào cũng được|giờ hành chính)\b/i);
    if (timeMatch && timeMatch[1]) {
        preferredTime = timeMatch[1].trim();
    }

    // 5. Phân loại Yêu cầu gặp Admin / Ban Quản Lý (ADMIN_REQUEST)
    const isAdminReq = /\b(admin|quản lý|quan ly|gặp admin|gap admin|gọi admin|goi admin|gặp quản lý|gap quan ly|gặp nhân viên|gap nhan vien|nhân viên|nhan vien|chủ nhà|chu nha|hỗ trợ trực tiếp|ho tro truc tiep)\b/i.test(text) || /\b(admin|quan ly|gap admin|goi admin|gap quan ly|gap nhan vien|nhan vien|chu nha|ho tro truc tiep)\b/i.test(normText);

    if (isAdminReq) {
        return {
            intent: "ADMIN_REQUEST",
            roomNumber,
            deviceType: "Yêu cầu gặp Admin / Ban quản lý",
            urgencyLevel: "HIGH",
            summary: `📩 YÊU CẦU GẶP ADMIN / QUẢN LÝ từ phòng ${roomNumber || "Chưa rõ"}: "${text}"`,
            recommendedButtons: [
                { title: "📞 Gọi Hotline Admin", payload: "Liên hệ" },
                { title: "🔧 Báo sự cố", payload: "Báo sự cố" },
            ],
            preferredTime,
            phone,
        };
    }

    // 6. Phân loại Khẩn cấp (EMERGENCY) - Cháy, nổ, chập điện, cấp cứu
    const isEmergency = (/\b(chay nha|bi chay|dang chay|chap dien|hoa hoan|boc khoi|phat no|cuu voi|khan cap|bao chay|tai nan)\b/i.test(normText)) && !/\b(phong chay|pccc|chay nuoc)\b/i.test(normText);

    if (isEmergency) {
        return {
            intent: "EMERGENCY",
            roomNumber,
            deviceType: deviceType || "Sự cố khẩn cấp",
            urgencyLevel: "HIGH",
            summary: `🚨 CẢNH BÁO KHẨN CẤP tại phòng ${roomNumber || "Chưa rõ"}: "${text}"`,
            recommendedButtons: [
                { title: "📞 GỌI HOTLINE GẤP", payload: "Liên hệ" },
                { title: "🚨 An toàn PCCC", payload: "PCCC" },
            ],
            preferredTime,
            phone,
        };
    }

    // 6.5. Phân loại Yêu cầu mở cổng / mở phòng / Shipper / Gara / Cửa sảnh / Mật khẩu / Mã PIN (GATE_ACCESS)
    const isGateAccess = isGateAccessIntent(text, normText);

    if (isGateAccess) {
        let doorType: GateDoorType = "UNSPECIFIED";
        let direction: GateDirection = "UNSPECIFIED";

        // 1. Phân loại Cửa / Cổng:
        const isCuaTo = /\b(cua to|cong to|cong lon|cua lon|mo cua to|mo cong lon)\b/i.test(normText)
            || /\b(cửa to|cổng to|cổng lớn|cửa lớn|mở cửa to|mở cổng lớn)\b/i.test(text);

        const isCuaNho = /\b(cua nho|cong nho|cua phu|mo cua nho|mo cong nho|shipper|ship hang|giao hang|ship do|nhan hang|don hang)\b/i.test(normText)
            || /\b(cửa nhỏ|cổng nhỏ|cửa phụ|mở cửa nhỏ|mở cổng nhỏ|shipper|ship hàng|giao hàng|ship đồ|nhận hàng|đơn hàng)\b/i.test(text);

        const isGara = /\b(gara|ham xe|ham gara|cua gara|mo gara|gui xe|cat xe)\b/i.test(normText)
            || /\b(gara|hầm xe|hầm gara|cửa gara|mở gara|gửi xe|cất xe)\b/i.test(text);

        const isCuaSanh = /\b(cua sanh|mo cua sanh|mo sanh|vao sanh|pass sanh|ma sanh|cong sanh)\b/i.test(normText)
            || /^(sanh|cua sanh)$/i.test(normText)
            || /\b(cửa sảnh|mở cửa sảnh|mở sảnh|vào sảnh|pass sảnh|mã sảnh|cổng sảnh)\b/i.test(text)
            || /^(sảnh|cửa sảnh)$/i.test(text.trim());

        const isRoom = /\b(cua phong|phong rieng|vao phong|mo phong|pass phong|ma phong|cua lab|phong lab|mo lab)\b/i.test(normText)
            || /^(phong|cua phong|lab|phong lab)$/i.test(normText)
            || /\b(cửa phòng|phòng riêng|vào phòng|mở phòng|pass phòng|mã phòng|cửa lab|phòng lab|mở lab)\b/i.test(text);

        if (isCuaTo) doorType = "CUA_TO";
        else if (isCuaNho) doorType = "CUA_NHO";
        else if (isGara) doorType = "GARA";
        else if (isCuaSanh) doorType = "CUA_SANH";
        else if (isRoom) doorType = "ROOM";
        else doorType = "UNSPECIFIED";

        // 2. Phân loại Chiều (Vào hay Ra):
        const isIn = /\b(chieu vao|di vao|ben ngoai vao|vao)\b/i.test(normText)
            || /\b(chiều vào|đi vào|bên ngoài vào|vào)\b/i.test(text);
        const isOut = /\b(chieu ra|di ra|ra ngoai|ra)\b/i.test(normText)
            || /\b(chiều ra|đi ra|ra ngoài|ra)\b/i.test(text);

        // Chỉ xác định chiều khi người dùng nói rõ chiều vào / chiều ra
        const hasExplicitIn = /\b(chieu vao|di vao|ben ngoai vao|in)\b/i.test(normText)
            || /\b(chieu\s*vao)\b/i.test(normText)
            || (doorType !== "UNSPECIFIED" && /\b(vao)\b/i.test(normText) && !/\b(vao phong|vao cong|vao gara|vao nha)\b/i.test(normText));
        const hasExplicitOut = /\b(chieu ra|di ra|ra ngoai|out)\b/i.test(normText)
            || /\b(chieu\s*ra)\b/i.test(normText)
            || (doorType !== "UNSPECIFIED" && /\b(ra)\b/i.test(normText));

        if (hasExplicitIn && !hasExplicitOut) {
            direction = "IN";
        } else if (hasExplicitOut && !hasExplicitIn) {
            direction = "OUT";
        } else {
            direction = "UNSPECIFIED";
        }

        let gateTarget: GateAccessTarget = "GATE";
        if (doorType === "ROOM") gateTarget = "ROOM";
        else if (doorType === "CUA_NHO") gateTarget = "SHIPPER";

        const needsForgotCardConfirmation = shouldConfirmForgotCard(text, normText, doorType);

        // Tạo danh sách button tương ứng theo trạng thái hội thoại:
        let recommendedButtons: QuickReplyButton[];
        if (needsForgotCardConfirmation) {
            recommendedButtons = [
                { title: "Có", payload: "Có" },
                { title: "Không", payload: "Không" },
            ];
        } else if (doorType === "UNSPECIFIED") {
            recommendedButtons = [
                { title: "🚪 Cửa to", payload: "Cửa to" },
                { title: "🚶 Cửa nhỏ", payload: "Cửa nhỏ" },
                { title: "🚗 Cửa gara", payload: "Cửa gara" },
                { title: "🏠 Cửa phòng", payload: "Cửa phòng" },
                { title: "🏢 Cửa sảnh", payload: "Cửa sảnh" },
            ];
        } else if (doorType !== "ROOM" && doorType !== "CUA_SANH" && direction === "UNSPECIFIED") {
            const doorName = doorType === "CUA_TO" ? "Cửa to" : doorType === "CUA_NHO" ? "Cửa nhỏ" : "Gara";
            recommendedButtons = [
                { title: `🟢 Chiều vào (${doorName})`, payload: `${doorName} chiều vào` },
                { title: `🔴 Chiều ra (${doorName})`, payload: `${doorName} chiều ra` },
                { title: "🔙 Chọn cửa khác", payload: "Lấy passcode" },
            ];
        } else {
            recommendedButtons = [
                { title: "🚪 Cửa to", payload: "Cửa to" },
                { title: "🚶 Cửa nhỏ", payload: "Cửa nhỏ" },
                { title: "🚗 Cửa gara", payload: "Cửa gara" },
                { title: "🏠 Cửa phòng", payload: "Cửa phòng" },
                { title: "🏢 Cửa sảnh", payload: "Cửa sảnh" },
            ];
        }

        const doorLabel = doorType === "CUA_TO" ? "CỬA TO" : doorType === "CUA_NHO" ? "CỬA NHỎ" : doorType === "GARA" ? "GARA" : doorType === "CUA_SANH" ? "CỬA SẢNH" : doorType === "ROOM" ? "PHÒNG" : "CHỌN CỬA";
        const dirLabel = direction === "IN" ? "VÀO" : direction === "OUT" ? "RA" : "CHƯA CHỌN CHIỀU";

        return {
            intent: "GATE_ACCESS",
            roomNumber,
            deviceType: undefined,
            urgencyLevel: "MEDIUM",
            summary: `🔑 YÊU CẦU PASSCODE (${doorLabel} - ${dirLabel}) từ phòng ${roomNumber || "Chưa rõ"}: "${text}"`,
            recommendedButtons,
            preferredTime,
            phone,
            gateTarget,
            doorType,
            direction,
            needsForgotCardConfirmation,
        };
    }

    // 7. Phân loại Phàn nàn Tiếng ồn (NOISE_COMPLAINT)
    const isNoise = /\b(on|on ao|tieng on|hang xom on|mo nhac to|karaoke|hat ho)\b/i.test(normText);

    if (isNoise) {
        return {
            intent: "NOISE_COMPLAINT",
            roomNumber,
            deviceType: "tiếng ồn",
            urgencyLevel: "HIGH",
            summary: `🔊 PHÀN NÀN TIẾNG ỒN từ phòng ${roomNumber || "Chưa rõ"}: "${text}"`,
            recommendedButtons: [
                { title: "📜 Quy định tiếng ồn", payload: "Nội quy nhà" },
                { title: "📞 Báo Quản lý ngay", payload: "Liên hệ" },
            ],
            preferredTime,
            phone,
        };
    }

    // 8. Phân loại Báo hỏng thiết bị (REPORT_ISSUE)
    const isIssue = /\b(hu|hong|hu hong|bi hu|bi hong|bao hu|su co|bao hong|khong lanh|bi ket|ro ri|chay nuoc|khong chay|mat dien|mat nuoc|goi tho|hong do|khong sang|tat|chay|khong len|hu den|hong den)\b/i.test(normText);
    const { isWifiCredentialAsk } = isWifiOnlyQuery(text);

    if ((isIssue || deviceType) && !(isWifiCredentialAsk && !deviceType)) {
        return {
            intent: "REPORT_ISSUE",
            roomNumber,
            deviceType,
            urgencyLevel: "MEDIUM",
            summary: `🛠️ BÁO SỰ CỐ TẠI PHÒNG ${roomNumber || "Chưa rõ"}: ${deviceType ? `Thiết bị [${deviceType}]` : "Chưa rõ thiết bị cụ thể"} - Nội dung: "${text}"`,
            recommendedButtons: [
                { title: "🔧 Quy trình bảo trì", payload: "Bảo trì" },
                { title: "📞 Gọi thợ hỗ trợ", payload: "Liên hệ" },
            ],
            preferredTime,
            phone,
        };
    }

    // 9. Phân loại Chi phí / Hóa đơn (BILLING)
    const isBilling = /\b(tien dien|tien nuoc|phi dich vu|hoa don|tien nha|gia phong|chi phi)\b/i.test(normText);

    if (isBilling) {
        return {
            intent: "BILLING",
            roomNumber,
            deviceType: undefined,
            urgencyLevel: "LOW",
            summary: `💰 HỎI VỀ CHI PHÍ / HÓA ĐƠN: "${text}"`,
            recommendedButtons: [
                { title: "💰 Bảng phí dịch vụ", payload: "Chi phí" },
                { title: "📞 Nhờ hỗ trợ thu phí", payload: "Liên hệ" },
            ],
            preferredTime,
            phone,
        };
    }

    // 10. Mặc định: Thông tin chung (GENERAL_FAQ)
    return {
        intent: "GENERAL_FAQ",
        roomNumber,
        deviceType,
        urgencyLevel: "LOW",
        summary: `Hỏi đáp thông tin chung: "${text}"`,
        recommendedButtons: DEFAULT_BUTTONS,
        preferredTime,
        phone,
    };
}

export function getDefaultQuickReplies(): QuickReplyButton[] {
    return DEFAULT_BUTTONS;
}
