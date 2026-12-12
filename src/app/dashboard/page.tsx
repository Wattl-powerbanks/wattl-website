import type { Metadata } from "next";
import Gate from "./Gate";
import "./finance.css";
export const metadata: Metadata = {
  title: "Finance",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};
export default function Page() {
  return (
    <div className="finance">
      <Gate />
    </div>
  );
}
