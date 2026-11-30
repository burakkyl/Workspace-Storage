import { redirect } from 'next/navigation';

/** Kayıt sayfası kaldırıldı — giriş yalnızca oda açmak veya kodla girmektir. */
export default function SignupPage() {
  redirect('/');
}
