export const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Định dạng thời gian theo múi giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh),
 * bất kể server hay container đang chạy ở múi giờ nào (UTC, v.v.).
 */
export function formatVietnamDateTime(input: Date | number | string = Date.now()): string {
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) {
        return new Date().toLocaleString("vi-VN", {
            timeZone: VIETNAM_TIMEZONE,
            hour12: false,
        });
    }
    return date.toLocaleString("vi-VN", {
        timeZone: VIETNAM_TIMEZONE,
        hour12: false,
    });
}

/**
 * Lấy giờ hiện tại (0-23) theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 */
export function getVietnamHour(date: Date = new Date()): number {
    const hourStr = new Intl.DateTimeFormat("en-US", {
        timeZone: VIETNAM_TIMEZONE,
        hour: "2-digit",
        hourCycle: "h23",
    }).format(date);
    return Number(hourStr);
}

/**
 * Lấy các thành phần ngày/giờ theo múi giờ Việt Nam (YYYY, MM, DD, HH, mm, ss).
 */
export function getVietnamDateParts(date: Date = new Date()): {
    year: string;
    month: string;
    day: string;
    hour: string;
    minute: string;
    second: string;
} {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: VIETNAM_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);

    const pick = (type: string): string => parts.find((p) => p.type === type)?.value || "00";
    return {
        year: pick("year"),
        month: pick("month"),
        day: pick("day"),
        hour: pick("hour"),
        minute: pick("minute"),
        second: pick("second"),
    };
}
