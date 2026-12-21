import { getContext } from '@/lib/context';
import Nav from '@/components/Nav';
import Toaster from '@/components/Toaster';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getContext();
  return (
    <div className="shell">
      <Toaster>
        {children}
        <Nav lang={lang} />
      </Toaster>
    </div>
  );
}
