import nodemailer from "nodemailer";
import env from "../config/env.js";

const transporter = nodemailer.createTransport({
    host: env.EMAIL_HOST,
    port: env.EMAIL_PORT,
    secure: false,
    auth: env.EMAIL_USER
        ? {
              user: env.EMAIL_USER,
              pass: env.EMAIL_PASSWORD,
          }
        : undefined,
    tls: {
        rejectUnauthorized: false,
    },
});

export const sendEmail = async (
    to: string,
    subject: string,
    html: string
) => {
    await transporter.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject,
        html,
    });
};