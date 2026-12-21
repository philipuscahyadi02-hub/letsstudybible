import { getContext } from '@/lib/context';
import Nav from '@/components/Nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getContext();
  return (
    <div className="shell">
      {children}
      <Nav lang={lang} />
    </div>
  );
}
