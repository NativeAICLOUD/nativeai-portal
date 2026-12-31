import NativePayPage from "@/app/components/partials/payment-automation/NativePayPage";
import { nativePayMetadata } from "@/app/components/partials/payment-automation/content";

export const metadata = nativePayMetadata("en");

export default function PaymentAutomationPage() {
  return <NativePayPage lang="en" />;
}
