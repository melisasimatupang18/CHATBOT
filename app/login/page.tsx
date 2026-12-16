import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/security/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/knowledge");
  }
  return <LoginForm />;
}
