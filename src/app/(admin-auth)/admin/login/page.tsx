import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#4a5c68]">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
