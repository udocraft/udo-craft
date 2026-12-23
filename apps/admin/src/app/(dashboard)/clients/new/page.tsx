"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { hasContact } from "@/lib/leads/customer-data";
import { clientKey } from "@/lib/leads/links";
import { FormPage } from "@/components/page-templates";
import { ClientFormFields, EMPTY_CLIENT, clientHref } from "../_lib/clients";

export default function NewClientPage() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [saving, setSaving] = useState(false);

  return (
    <FormPage
      title="Новий клієнт"
      backHref="/clients"
      breadcrumbs={[{ label: "Клієнти", href: "/clients" }, { label: "Новий" }]}
      submitLabel="Додати"
      submitting={saving}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return toast.error("Вкажіть ім'я");
        if (!hasContact(form)) return toast.error("Вкажіть хоча б один контакт: телефон, email або соцмережу");
        setSaving(true);
        const customer = { name: form.name.trim(), email: form.email.trim() || undefined, phone: form.phone.trim() || undefined, company: form.company.trim() || undefined, social_channel: form.social_channel.trim() || undefined };
        try {
          const res = await fetch("/api/leads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              // Clients are stored as orders. A draft does not land in the work queue.
              status: "draft",
              customer_data: customer,
              total_amount_cents: 0,
            }),
          });
          if (!res.ok) throw new Error((await res.json()).error || "Помилка");
          toast.success("Клієнта додано");
          const lead = await res.json();
          router.push(clientHref(clientKey({ id: lead.id, customer_data: customer })));
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Помилка");
          setSaving(false);
        }
      }}
    >
      <ClientFormFields form={form} onChange={setForm} />
    </FormPage>
  );
}
