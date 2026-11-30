import { redirect } from 'next/navigation';

/** E-posta/şifre girişi kaldırıldı — giriş yalnızca oda açmak veya kodla girmektir. */
export default function LoginPage() {
  redirect('/');
}
