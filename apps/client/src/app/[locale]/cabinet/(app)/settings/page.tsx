"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslations } from "next-intl";
import { profileFrom } from "@/lib/profile";
import { CabinetListSkeleton, CabinetPage } from "../_components/CabinetPage";
import { Loader2, Eye, EyeOff } from "lucide-react";

/** Password field with a button that shows what was typed. */
function PasswordInput({ invalid, ...props }: { invalid: boolean } & React.ComponentProps<typeof Input>) {
  const t = useTranslations("cabinet.security");
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" aria-invalid={invalid || undefined} aria-describedby={invalid ? "password-error" : undefined} />
      <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 right-0 text-muted-foreground" aria-label={t(visible ? "hide" : "show")} onClick={() => setVisible((v) => !v)}>
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  const t = useTranslations("cabinet");
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<{ email: string; id: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile fields
  const [contactName, setContactName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [edrpou, setEdrpou] = useState("");
  const [socialChannel, setSocialChannel] = useState("");

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Auth check and prefill
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        router.push("/cabinet/login");
        return;
      }
      setUser({ email: authUser.email!, id: authUser.id });

      // Fetch last order to prefill profile
      const { data: lastOrder } = await supabase
        .from("leads")
        .select("customer_data")
        .eq("customer_data->>email", authUser.email!)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const profile = profileFrom(authUser.user_metadata, lastOrder?.customer_data);
      setContactName(profile.name);
      setCompanyName(profile.company);
      setPhone(profile.phone);
      setEdrpou(profile.edrpou);
      setSocialChannel(profile.social);
      setLoading(false);
    };
    fetchUser();
  }, [supabase, router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);

    try {
      // Update user metadata with profile info
      const { error } = await supabase.auth.updateUser({
        data: {
          contact_name: contactName,
          company_name: companyName,
          phone,
          edrpou,
          social_channel: socialChannel,
        },
      });

      if (error) throw error;
      toast.success(t("profile.saved"));
    } catch (error) {
      console.error("[cabinet/settings] save profile failed", error);
      toast.error(t("profile.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!newPassword || newPassword.length < 8) {
      setPasswordError(t("security.min"));
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t("security.mismatch"));
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError(t("security.same"));
      return;
    }

    setChangingPassword(true);

    try {
      // First verify current password by attempting to sign in
      if (user) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });

        if (signInError) {
          setPasswordError(t("security.wrongCurrent"));
          setChangingPassword(false);
          return;
        }
      }

      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(t("security.changed"));
    } catch (error) {
      console.error("[cabinet/settings] change password failed", error);
      setPasswordError(t("security.changeFailed"));
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading || !user) {
    return (
      <CabinetPage title={t("settings")}>
        <div className="mx-auto max-w-2xl px-4 py-6 md:px-6"><CabinetListSkeleton /></div>
      </CabinetPage>
    );
  }

  return (
    <CabinetPage title={t("settings")}>
      <div>
        <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 md:px-6">
          {/* Profile Section */}
          <div className="rounded-card border border-border bg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-h4 font-semibold">{t("profile.title")}</h2>
              <p className="text-sm text-muted-foreground mt-1">{t("profile.subtitle")}</p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">{t("details.email")}</Label>
                <Input id="email" type="email" value={user.email} readOnly className="bg-muted text-muted-foreground cursor-not-allowed" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">{t("profile.name")}</Label>
                  <Input
                    id="contact-name"
                    autoComplete="name"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={t("profile.namePlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="company">{t("profile.company")}</Label>
                  <Input
                    id="company"
                    autoComplete="organization"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={t("profile.companyPlaceholder")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">{t("profile.phone")}</Label>
                  <Input
                    id="phone"
                    autoComplete="tel"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+380 XX XXX XX XX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edrpou">{t("profile.edrpou")}</Label>
                  <Input
                    id="edrpou"
                    inputMode="numeric"
                    value={edrpou}
                    onChange={(e) => setEdrpou(e.target.value)}
                    placeholder="12345678"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="social">Telegram / Instagram</Label>
                <Input
                  id="social"
                  value={socialChannel}
                  onChange={(e) => setSocialChannel(e.target.value)}
                  placeholder={t("profile.socialPlaceholder")}
                />
              </div>

              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                {saving ? t("profile.saving") : t("profile.save")}
              </Button>
            </form>
          </div>

          {/* Password Section */}
          <div className="rounded-card border border-border bg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-h4 font-semibold">{t("security.title")}</h2>
              <p className="text-sm text-muted-foreground mt-1">{t("security.subtitle")}</p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="current-password">{t("security.current")}</Label>
                <PasswordInput
                  id="current-password"
                  autoComplete="current-password"
                  invalid={!!passwordError}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t("security.currentPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t("security.new")}</Label>
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  invalid={!!passwordError}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("security.newPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">{t("security.confirm")}</Label>
                <PasswordInput
                  id="confirm-password"
                  autoComplete="new-password"
                  invalid={!!passwordError}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("security.confirmPlaceholder")}
                />
              </div>

              {passwordError && <p id="password-error" role="alert" className="text-sm text-destructive">{passwordError}</p>}

              <Button type="submit" disabled={changingPassword} className="w-full sm:w-auto">
                {changingPassword ? <Loader2 className="size-4 animate-spin" /> : null}
                {changingPassword ? t("security.changing") : t("security.change")}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </CabinetPage>
  );
}
