import dotenv from 'dotenv';
import emailjs from '@emailjs/nodejs';

dotenv.config();

interface SendEmailOptions {
  templateId: string;
  templateParams: Record<string, unknown>;
}

export const sendEmail = async ({ templateId, templateParams }: SendEmailOptions): Promise<void> => {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;

  if (!templateId) {
    throw new Error('EmailJS template ID is required');
  }

  if (!serviceId) {
    throw new Error('EMAILJS_SERVICE_ID is not configured');
  }

  if (!publicKey) {
    throw new Error('EMAILJS_PUBLIC_KEY is not configured');
  }

  await emailjs.send(serviceId, templateId, templateParams, {
    publicKey,
    privateKey,
  });
};
