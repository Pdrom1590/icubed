// File: app/lib/mail.ts
import nodemailer from "nodemailer";

export type OtpEmailType = "VERIFY_EMAIL" | "RESET_PASSWORD";

function getMailConfig() {
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || "").trim();
  const pass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || "").trim();
  const host = (process.env.SMTP_HOST || "").trim();
  const rawPort = Number(process.env.SMTP_PORT || 587);
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  return { user, pass, host, port, secure };
}

function getSafeAppUrl(): string | null {
  const raw = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  return /^https?:\/\//i.test(raw) ? raw : null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createTransporter(cfg: ReturnType<typeof getMailConfig>) {
  if (cfg.host) {
    return nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
    });
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: cfg.user, pass: cfg.pass },
  });
}

function buildEmailLayout(params: {
  preheader: string;
  badge: string;
  badgeBg: string;
  badgeColor: string;
  title: string;
  bodyHtml: string;
  footerNote?: string;
}) {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f4f8;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 28px rgba(15,23,42,0.06);">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#7e22ce 0%,#a855f7 55%,#c084fc 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color:#111115;padding:22px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:8px;background-color:#9333ea;color:#ffffff;font-family:Georgia,serif;font-size:18px;font-weight:bold;vertical-align:middle;">I</span>
                    <span style="display:inline-block;margin-left:9px;font-size:18px;font-weight:800;letter-spacing:1.2px;color:#f8fafc;vertical-align:middle;"><span style="font-family:Georgia,serif;color:#c084fc;">I</span>CUBED</span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;background-color:${params.badgeBg};color:${params.badgeColor};">
                      ${escapeHtml(params.badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 26px 28px;">
              <h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.35;font-weight:800;color:#0f172a;">
                ${escapeHtml(params.title)}
              </h1>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.6;color:#64748b;">
              ${params.footerNote ? `<p style="margin:0 0 8px 0;">${params.footerNote}</p>` : ""}
              <p style="margin:0;color:#94a3b8;">
                Email này được gửi tự động từ <strong>ICUBED</strong> — không gian lập kế hoạch và ghi chú học tập. Vui lòng không trả lời email này.<br />
                © ${year} ICUBED.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOtpEmail(
  to: string,
  otp: string,
  type: OtpEmailType = "RESET_PASSWORD"
) {
  const cfg = getMailConfig();

  if (!cfg.user || !cfg.pass) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[ICUBED DEV OTP] Email: ${to} | Loại: ${type} | Mã OTP: ${otp} (hiệu lực 5 phút)\n`);
      return;
    }
    throw new Error("Chưa cấu hình SMTP_USER/SMTP_PASS (hoặc EMAIL_USER/EMAIL_PASS).");
  }

  const meta: Record<
    OtpEmailType,
    { subject: string; badge: string; title: string; intro: string; ignoreHint: string }
  > = {
    VERIFY_EMAIL: {
      subject: "Mã xác thực email tài khoản ICUBED",
      badge: "Xác thực",
      title: "Xác thực địa chỉ email",
      intro:
        "Bạn đang yêu cầu xác thực địa chỉ email cho tài khoản ICUBED. Nhập mã gồm 6 chữ số dưới đây vào mục Tài khoản để hoàn tất.",
      ignoreHint:
        "Nếu bạn không thực hiện yêu cầu này, bạn có thể yên tâm bỏ qua email này.",
    },
    RESET_PASSWORD: {
      subject: "Mã OTP đặt lại mật khẩu ICUBED",
      badge: "Bảo mật",
      title: "Đặt lại mật khẩu",
      intro:
        "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản ICUBED gắn với email này. Nhập mã OTP dưới đây để tạo mật khẩu mới.",
      ignoreHint:
        "Nếu bạn không yêu cầu đặt lại mật khẩu, đừng chia sẻ mã này và có thể bỏ qua email.",
    },
  };

  const m = meta[type];
  const safeOtp = escapeHtml(otp);
  const safeTo = escapeHtml(to);

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:#334155;">
      ${escapeHtml(m.intro)}
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;">
      <tr>
        <td align="center" style="background-color:#f5f3ff;border:1.5px dashed #9333ea;border-radius:14px;padding:22px 16px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#7e22ce;margin-bottom:8px;">
            Mã xác thực của bạn
          </div>
          <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:#0f172a;padding-left:10px;line-height:1.2;">
            ${safeOtp}
          </div>
          <div style="display:inline-block;margin-top:12px;padding:4px 12px;border-radius:999px;background-color:#ede9fe;color:#6b21a8;font-size:12px;font-weight:600;">
            Hiệu lực trong 5 phút
          </div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 0 0;">
      <tr>
        <td style="background-color:#fffbeb;border-left:4px solid #f59e0b;border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.55;color:#78350f;">
          <strong>Lưu ý bảo mật:</strong> Tuyệt đối không chia sẻ mã OTP này cho bất kỳ ai, kể cả người tự xưng là bộ phận hỗ trợ.
        </td>
      </tr>
    </table>
  `;

  const html = buildEmailLayout({
    preheader: `Mã OTP ICUBED của bạn là ${otp} (hiệu lực 5 phút).`,
    badge: m.badge,
    badgeBg: "rgba(168,85,247,0.22)",
    badgeColor: "#e9d5ff",
    title: m.title,
    bodyHtml,
    footerNote: `Gửi tới <strong>${safeTo}</strong>. ${escapeHtml(m.ignoreHint)}`,
  });

  await createTransporter(cfg).sendMail({
    from: `"ICUBED" <${cfg.user}>`,
    to,
    subject: m.subject,
    text: `${m.title}\n\nMã OTP của bạn là: ${otp}\nMã có hiệu lực trong 5 phút. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.\n\n${m.ignoreHint}`,
    html,
  });
}

export async function sendPasswordChangedEmail(
  to: string,
  userName?: string | null
) {
  const cfg = getMailConfig();

  if (!cfg.user || !cfg.pass) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[ICUBED DEV MAIL] Bỏ qua email báo đổi mật khẩu tới ${to} (chưa cấu hình SMTP).\n`);
      return;
    }
    throw new Error("Chưa cấu hình SMTP_USER/SMTP_PASS (hoặc EMAIL_USER/EMAIL_PASS).");
  }

  const nowStr = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  const cleanName = userName?.trim() || "";
  const greetingText = cleanName ? `Xin chào ${cleanName},` : "Xin chào,";
  const appUrl = getSafeAppUrl();

  const ctaHtml = appUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 6px 0;">
        <tr>
          <td style="border-radius:10px;background-color:#9333ea;">
            <a href="${escapeHtml(appUrl)}/forgot-password" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
              Đặt lại mật khẩu ngay
            </a>
          </td>
        </tr>
      </table>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.65;color:#334155;">
      ${escapeHtml(greetingText)}
    </p>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:#334155;">
      Mật khẩu cho tài khoản <strong>ICUBED</strong> của bạn vừa được thay đổi thành công.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:0 0 18px 0;">
      <tr>
        <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#334155;">
          <div><span style="color:#64748b;">Tài khoản:</span> <strong>${escapeHtml(to)}</strong></div>
          <div><span style="color:#64748b;">Thời gian:</span> <strong>${escapeHtml(nowStr)} (GMT+7)</strong></div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td style="background-color:#fef2f2;border-left:4px solid #ef4444;border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.6;color:#7f1d1d;">
          Nếu <strong>không phải bạn</strong> thực hiện thay đổi này, hãy sử dụng chức năng <em>Quên mật khẩu</em> để đặt lại mật khẩu ngay lập tức nhằm bảo vệ tài khoản.
        </td>
      </tr>
    </table>
    ${ctaHtml}
  `;

  const html = buildEmailLayout({
    preheader: `Mật khẩu tài khoản ICUBED của bạn vừa thay đổi lúc ${nowStr}.`,
    badge: "Cảnh báo",
    badgeBg: "rgba(239,68,68,0.22)",
    badgeColor: "#fecaca",
    title: "Mật khẩu đã được thay đổi",
    bodyHtml,
    footerNote: "Nếu bạn là người thực hiện thay đổi này, bạn có thể yên tâm bỏ qua email.",
  });

  await createTransporter(cfg).sendMail({
    from: `"ICUBED" <${cfg.user}>`,
    to,
    subject: "Cảnh báo bảo mật: Mật khẩu ICUBED của bạn đã được thay đổi",
    text: `${greetingText}\n\nMật khẩu tài khoản ICUBED (${to}) vừa được thay đổi vào lúc ${nowStr} (GMT+7).\n\nNếu là bạn thực hiện, vui lòng bỏ qua email này.\nNếu KHÔNG phải bạn, hãy đặt lại mật khẩu ngay${appUrl ? ` tại ${appUrl}/forgot-password` : ""}.`,
    html,
  });
}



