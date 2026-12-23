import type { Metadata } from 'next';
import { Constants } from '@/Constants';
import BookingExperience from '../components/partials/booking/BookingExperience';

const title = 'Schedule a Call | NativeCloud';
const description =
  'Pick a time for a free 30-minute consultation with NativeCloud’s AI and cloud engineers on Microsoft Teams.';

// Same booking experience as the contact page, which is the canonical URL for it.
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: Constants.PAGES.GET_IN_TOUCH },
  openGraph: { title, description, url: Constants.PAGES.GET_IN_TOUCH },
  twitter: { title, description },
};

export default function ScheduleCallPage() {
  return <BookingExperience />;
}
