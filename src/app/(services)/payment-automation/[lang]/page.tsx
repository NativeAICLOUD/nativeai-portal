import type { Metadata } from "next";
import NativePayPage from "@/app/components/partials/payment-automation/NativePayPage";
import { nativePayMetadata, type Lang } from "@/app/components/partials/payment-automation/content";

type Props = { params: Promise<{ lang: string }> };

// English lives at /payment-automation; any other segment is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => [{ lang: "mk" }, { lang: "sq" }];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return nativePayMetadata((await params).lang as Lang);
}

export default async function LocalizedPaymentAutomationPage({ params }: Props) {
  return <NativePayPage lang={(await params).lang as Lang} />;
}
