import nodemailer from 'nodemailer';

const testAccount = await nodemailer.createTestAccount();

// Create a test account or replace with real credentials.
const transporter = nodemailer.createTransport({
  host: 'smtp.ethereal.email',
  port: 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: 'elva37@ethereal.email',
    pass: '6UHnnPjRfhhRWgrXrA',
  },
});

export const sendEmail = async ({ to, subject, html }) => {
  try {
    const info = await transporter.sendMail({
      from: `'URL_Shortener 👻' <${testAccount.user}>`, // Corrected 'from' field
      to,
      subject,
      html,
    });

    const testEmailUrl = nodemailer.getTestMessageUrl(info); // Use the correct variable here
    console.log('Verify your email here:', testEmailUrl); // Log the correct URL
  } catch (err) {
    console.error('Error sending email:', err);
  }
};
