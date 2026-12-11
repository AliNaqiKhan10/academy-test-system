import { redirect } from "next/navigation";

// The proxy routes signed-in users to their home; everyone else goes to /login.
export default function Home() {
  redirect("/login");
}
