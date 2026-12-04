import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { COMPANY_ABN } from "./car-presentation.js";

export type BookingNotice =
  | "reserved"
  | "desk_confirmed"
  | "paid"
  | "cancelled"
  | "refunded"
  | "payment_failed"
  | "expired"
  | "completed";

type Stop = { date: string; time: string; location: string };

export type BookingMail = {
  kind: BookingNotice;
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  residentialAddress?: string | null;
  vehicle: string;
  vehicleImage?: string | null;
  vehicleDetails: string[];
  pickup: Stop;
  returnAt: Stop;
  rentalDays: number;
  lines: Array<{ label: string; amount: number }>;
  total: number;
  paymentOption: string;
  paymentStatus: string;
  cancellationPolicy: string;
  refundNote?: string;
};

const COMPANY_NAME = "TasDrive Rentals";
const OFFICE_EMAIL = env.BOOKING_NOTIFY_EMAIL ?? "info@tasdriverentals.com.au";

const mailer = () => {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
};

const fromAddress = () =>
  env.SMTP_FROM || `${COMPANY_NAME} <${env.SMTP_USER}>`;

const sendMail = async (input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) => {
  const transport = mailer();
  if (!transport) {
    console.warn(`Email skipped. SMTP is not configured. ${input.subject}`);
    return false;
  }

  await transport.sendMail({
    from: fromAddress(),
    to: input.to,
    subject: input.subject,
    text: input.text,
    ...(input.html ? { html: input.html } : {}),
  });
  return true;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(amount);

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// What the customer sees for each event: subject, heading, and the opening message.
const customerNotice: Record<
  BookingNotice,
  (mail: BookingMail) => { subject: string; heading: string; message: string; tone: "good" | "wait" | "bad" }
> = {
  reserved: (mail) => ({
    subject: `Complete your payment – booking ${mail.reference}`,
    heading: "Your vehicle is on hold",
    message:
      "We are holding this vehicle for about 30 minutes. Complete the card payment to confirm your booking.",
    tone: "wait",
  }),
  desk_confirmed: (mail) => ({
    subject: `Booking confirmed – ${mail.reference}`,
    heading: "Your booking is confirmed",
    message: "Thank you for booking with us. Please pay the total at the desk when you collect the vehicle.",
    tone: "good",
  }),
  paid: (mail) => ({
    subject: `Booking confirmed – ${mail.reference}`,
    heading: "Your booking is confirmed",
    message: "Thank you for booking with us. Your card payment has been received.",
    tone: "good",
  }),
  cancelled: (mail) => ({
    subject: `Booking cancelled – ${mail.reference}`,
    heading: "Your booking has been cancelled",
    message: "This booking has been cancelled.",
    tone: "bad",
  }),
  refunded: (mail) => ({
    subject: `Refund processed – ${mail.reference}`,
    heading: "Your refund has been processed",
    message: "The card payment for this booking has been refunded. It can take a few business days to appear on your card.",
    tone: "good",
  }),
  payment_failed: (mail) => ({
    subject: `Payment not completed – ${mail.reference}`,
    heading: "Your payment did not go through",
    message:
      "The vehicle is still held until the payment window ends. You can try the card again from the booking page.",
    tone: "bad",
  }),
  expired: (mail) => ({
    subject: `Booking hold expired – ${mail.reference}`,
    heading: "Your booking hold has expired",
    message: "The payment window ended, so the vehicle was released. Please start a new booking if you still need it.",
    tone: "bad",
  }),
  completed: (mail) => ({
    subject: `Thank you for renting with us – ${mail.reference}`,
    heading: "Your rental is complete",
    message: "Thank you for travelling with us. We hope to see you again soon.",
    tone: "good",
  }),
};

const officeTitles: Record<BookingNotice, string> = {
  reserved: "New Pay Now booking waiting for payment",
  desk_confirmed: "New Pay at Desk booking",
  paid: "Pay Now payment received",
  cancelled: "Booking cancelled",
  refunded: "Card payment refunded",
  payment_failed: "Card payment failed",
  expired: "Unpaid booking hold expired",
  completed: "Rental marked complete",
};

const toneColours = {
  good: { bg: "#e8f5ee", fg: "#17663a" },
  wait: { bg: "#fff6e0", fg: "#8a5a00" },
  bad: { bg: "#fdeceb", fg: "#a12a1f" },
};

const textDetails = (mail: BookingMail) =>
  [
    `Booking reference: ${mail.reference}`,
    "",
    `Vehicle: ${mail.vehicle}`,
    `Pick-up: ${mail.pickup.date} at ${mail.pickup.time}, ${mail.pickup.location}`,
    `Return: ${mail.returnAt.date} at ${mail.returnAt.time}, ${mail.returnAt.location}`,
    `Rental length: ${mail.rentalDays} ${mail.rentalDays === 1 ? "day" : "days"}`,
    "",
    "Price summary:",
    ...mail.lines.map((line) => `  ${line.label}: ${money(line.amount)}`),
    `  Total (GST included): ${money(mail.total)}`,
    "",
    `Payment: ${mail.paymentOption} – ${mail.paymentStatus}`,
    "",
    `Driver: ${mail.customerName}`,
    `Email: ${mail.customerEmail}`,
    ...(mail.customerPhone ? [`Phone: ${mail.customerPhone}`] : []),
    ...(mail.residentialAddress ? [`Address: ${mail.residentialAddress}`] : []),
  ].join("\n");

const row = (label: string, value: string) => `
  <tr>
    <td style="padding:6px 0;color:#5f6b7a;font-size:14px;width:40%;vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:6px 0;color:#14202e;font-size:14px;text-align:right;vertical-align:top;">${escapeHtml(value)}</td>
  </tr>`;

const section = (title: string, body: string) => `
  <tr><td style="padding:24px 32px 0;">
    <h2 style="margin:0 0 8px;font-size:15px;color:#14202e;text-transform:uppercase;letter-spacing:.04em;">${escapeHtml(title)}</h2>
    ${body}
  </td></tr>`;

const stopBlock = (title: string, stop: Stop) => `
  <td style="width:50%;vertical-align:top;padding:12px;background:#f5f7fa;border-radius:8px;">
    <div style="font-size:12px;color:#5f6b7a;text-transform:uppercase;letter-spacing:.04em;">${escapeHtml(title)}</div>
    <div style="font-size:15px;color:#14202e;font-weight:600;margin-top:4px;">${escapeHtml(stop.date)}</div>
    <div style="font-size:14px;color:#14202e;">${escapeHtml(stop.time)}</div>
    <div style="font-size:14px;color:#5f6b7a;margin-top:4px;">${escapeHtml(stop.location)}</div>
  </td>`;

const bookingHtml = (
  mail: BookingMail,
  heading: string,
  message: string,
  tone: keyof typeof toneColours,
  extraNote?: string,
) => {
  const colours = toneColours[tone];
  const image = mail.vehicleImage
    ? `<img src="${escapeHtml(mail.vehicleImage)}" alt="${escapeHtml(mail.vehicle)}" width="200" style="display:block;width:200px;max-width:100%;height:auto;border-radius:8px;">`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#eef1f5;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">

  <tr><td style="background:#14202e;padding:20px 32px;color:#ffffff;font-size:20px;font-weight:700;">${COMPANY_NAME}</td></tr>

  <tr><td style="padding:28px 32px 0;">
    <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:${colours.bg};color:${colours.fg};font-size:12px;font-weight:700;">${escapeHtml(mail.paymentStatus)}</div>
    <h1 style="margin:12px 0 8px;font-size:24px;color:#14202e;">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 4px;font-size:15px;color:#14202e;">Hi ${escapeHtml(mail.customerName)},</p>
    <p style="margin:0;font-size:15px;line-height:1.5;color:#3b4654;">${escapeHtml(message)}</p>
    ${extraNote ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:#3b4654;">${escapeHtml(extraNote)}</p>` : ""}
    <div style="margin-top:16px;padding:12px 16px;background:#f5f7fa;border-radius:8px;">
      <span style="font-size:13px;color:#5f6b7a;">Booking reference</span><br>
      <span style="font-size:20px;font-weight:700;color:#14202e;letter-spacing:.03em;">${escapeHtml(mail.reference)}</span>
    </div>
  </td></tr>

  ${section(
    "Your vehicle",
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${image ? `<td style="width:210px;vertical-align:top;padding-right:16px;">${image}</td>` : ""}
      <td style="vertical-align:top;">
        <div style="font-size:17px;font-weight:700;color:#14202e;">${escapeHtml(mail.vehicle)}</div>
        <div style="font-size:14px;color:#5f6b7a;margin-top:6px;line-height:1.6;">${mail.vehicleDetails.map(escapeHtml).join(" · ")}</div>
      </td>
    </tr></table>`,
  )}

  ${section(
    `Rental details – ${mail.rentalDays} ${mail.rentalDays === 1 ? "day" : "days"}`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="8" style="margin:0 -8px;"><tr>
      ${stopBlock("Pick-up", mail.pickup)}
      ${stopBlock("Return", mail.returnAt)}
    </tr></table>`,
  )}

  ${section(
    "Price summary",
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${mail.lines.map((line) => row(line.label, money(line.amount))).join("")}
      <tr><td colspan="2" style="border-top:1px solid #dde2e8;padding-top:8px;"></td></tr>
      <tr>
        <td style="padding:6px 0;font-size:16px;font-weight:700;color:#14202e;">Total</td>
        <td style="padding:6px 0;font-size:16px;font-weight:700;color:#14202e;text-align:right;">${money(mail.total)}</td>
      </tr>
      <tr><td colspan="2" style="font-size:12px;color:#5f6b7a;">All prices in AUD, GST included.</td></tr>
    </table>`,
  )}

  ${section(
    "Payment",
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${row("Payment option", mail.paymentOption)}
      ${row("Payment status", mail.paymentStatus)}
    </table>`,
  )}

  ${section(
    "Driver details",
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${row("Name", mail.customerName)}
      ${row("Email", mail.customerEmail)}
      ${mail.customerPhone ? row("Phone", mail.customerPhone) : ""}
      ${mail.residentialAddress ? row("Residential address", mail.residentialAddress) : ""}
    </table>`,
  )}

  ${section(
    "Cancellation policy",
    `<p style="margin:0;font-size:14px;line-height:1.5;color:#3b4654;white-space:pre-line;">${escapeHtml(mail.cancellationPolicy)}</p>`,
  )}

  <tr><td style="padding:24px 32px 0;">
    <p style="margin:0;font-size:14px;line-height:1.5;color:#3b4654;">Please bring your driver licence and the card used for the booking when you collect the vehicle. Questions? Reply to this email or contact us at <a href="mailto:${escapeHtml(OFFICE_EMAIL)}" style="color:#1f5fbf;">${escapeHtml(OFFICE_EMAIL)}</a>.</p>
  </td></tr>

  <tr><td style="padding:24px 32px;margin-top:24px;">
    <div style="border-top:1px solid #dde2e8;padding-top:16px;font-size:12px;color:#8a94a3;line-height:1.5;">
      ${COMPANY_NAME} · ABN ${COMPANY_ABN}<br>
      This email was sent about booking ${escapeHtml(mail.reference)}.
    </div>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
};

const customerCopy = (mail: BookingMail) => {
  const notice = customerNotice[mail.kind](mail);
  return {
    subject: notice.subject,
    text: `Hi ${mail.customerName},\n\n${notice.message}\n${mail.refundNote ? `\n${mail.refundNote}\n` : ""}\n${textDetails(mail)}\n\nCancellation policy:\n${mail.cancellationPolicy}\n\n${COMPANY_NAME} · ABN ${COMPANY_ABN}\n${OFFICE_EMAIL}\n`,
    html: bookingHtml(mail, notice.heading, notice.message, notice.tone, mail.refundNote),
  };
};

const officeCopy = (mail: BookingMail) => {
  const title = officeTitles[mail.kind];
  return {
    subject: `${title} ${mail.reference}`,
    text: `${title}.\n${mail.refundNote ? `\n${mail.refundNote}\n` : ""}\n${textDetails(mail)}\n`,
    html: bookingHtml(mail, title, `Customer: ${mail.customerName} <${mail.customerEmail}>`, "wait", mail.refundNote),
  };
};

export const sendBookingEmails = async (mail: BookingMail) => {
  const customer = customerCopy(mail);
  const office = officeCopy(mail);
  try {
    await sendMail({ to: mail.customerEmail, ...customer });
    if (OFFICE_EMAIL.toLowerCase() !== mail.customerEmail.toLowerCase()) {
      await sendMail({ to: OFFICE_EMAIL, ...office });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email failed";
    console.error(`Booking email failed for ${mail.reference}: ${message}`);
  }
};

export const sendPasswordResetEmail = async (input: {
  email: string;
  name: string;
  otp: number;
}) => {
  try {
    return await sendMail({
      to: input.email,
      subject: "Your TasDrive password reset code",
      text: `Hello ${input.name},\n\nYour TasDrive password reset code is ${input.otp}. It expires in 10 minutes.\n\nIf you did not ask for this, you can ignore this email.\n`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email failed";
    console.error(`Password reset email failed for ${input.email}: ${message}`);
    return false;
  }
};
