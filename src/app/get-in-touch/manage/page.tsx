import type { Metadata } from 'next';
import ManageBooking from '@/app/components/partials/booking/ManageBooking';

export const metadata: Metadata = {
  title: 'Manage your consultation | NativeCloud',
  // Personal, link-only page — keep it out of search engines.
  robots: { index: false, follow: false },
};

type Search = Promise<{ [key: string]: string | string[] | undefined }>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function ManageBookingPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  return (
    <div className="hero-bg-blue min-h-[80vh] px-5 pb-20 pt-28 font-switzer sm:px-8 sm:pt-36">
      <ManageBooking id={one(params.b)} token={one(params.t)} initialAction={one(params.action)} />
    </div>
  );
}
