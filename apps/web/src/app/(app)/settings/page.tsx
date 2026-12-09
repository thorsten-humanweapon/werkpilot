import { getTranslations } from "next-intl/server";
import { can, effectiveHourlyRate, roleLabels, type Role } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { createAssetType, createGroup, setRequestEmailRequired, toggleMembership } from "./actions";
import { AssetIcon } from "@/components/assets/asset-icon";

export const metadata = { title: "Einstellungen" };

export default async function SettingsPage() {
  const { profile, workspace } = await getSession();
  const t = await getTranslations("settings");
  const tNav = await getTranslations("nav");
  const supabase = await createClient();
  const [{ data: members }, { data: groups }, { data: memberships }, { data: assetTypes }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, job_title, role, hourly_rate").order("full_name"),
    supabase.from("user_groups").select("id, name").order("name"),
    supabase.from("user_group_members").select("group_id, user_id"),
    supabase.from("asset_types").select("id, name, icon").order("name"),
  ]);
  const isAdmin = can(profile.role, "groups.manage");
  const canManageMasterdata = can(profile.role, "masterdata.manage");
  const money = new Intl.NumberFormat("de", { style: "currency", currency: workspace.currency });

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">{tNav("settings")}</h1>

      <Card>
        <CardHeader>
          <CardTitle>{t("workspace")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-3 gap-4 text-sm">
            <div><dt className="text-neutral-600">{t("name")}</dt><dd className="font-medium" data-testid="workspace-name">{workspace.name}</dd></div>
            <div><dt className="text-neutral-600">{t("currency")}</dt><dd className="font-medium">{workspace.currency}</dd></div>
            <div><dt className="text-neutral-600">{t("defaultHourlyRate")}</dt><dd className="font-medium">{money.format(workspace.default_hourly_rate)}</dd></div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("requestForm.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          {can(profile.role, "workspace.manage") ? (
            <form action={setRequestEmailRequired} className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="request_email_required"
                  defaultChecked={workspace.request_email_required}
                  className="h-4 w-4 accent-primary-600"
                  data-testid="email-required"
                />
                {t("requestForm.emailRequired")}
              </label>
              <Button type="submit" size="sm" variant="outline">{t("requestForm.save")}</Button>
            </form>
          ) : (
            <p className="text-sm">{workspace.request_email_required ? t("requestForm.emailRequired") : t("requestForm.emailOptional")}</p>
          )}
          <p className="mt-2 text-xs text-neutral-600">{t("requestForm.hint")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("members")}</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-left text-sm" data-testid="members-table">
            <thead className="text-neutral-600">
              <tr><th className="py-2">{t("name")}</th><th>{t("jobTitle")}</th><th>{t("role")}</th><th>{t("hourlyRate")}</th></tr>
            </thead>
            <tbody>
              {(members ?? []).map((m) => (
                <tr key={m.id} className="border-t border-neutral-100">
                  <td className="py-2 font-medium">{m.full_name}</td>
                  <td>{m.job_title ?? "–"}</td>
                  <td>{roleLabels[m.role as Role]}</td>
                  <td>
                    {money.format(
                      effectiveHourlyRate(
                        { hourly_rate: m.hourly_rate === null ? null : Number(m.hourly_rate) },
                        workspace,
                      ),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("groups")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {(groups ?? []).length === 0 ? <p className="text-sm text-neutral-600">{t("noGroups")}</p> : null}
          {(groups ?? []).map((g) => {
            const ids = new Set((memberships ?? []).filter((x) => x.group_id === g.id).map((x) => x.user_id));
            return (
              <div key={g.id} className="rounded-md border border-neutral-200 p-3" data-testid="group">
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="font-medium">{g.name}</h3>
                  <span className="text-xs text-neutral-600">{t("membersCount", { count: ids.size })}</span>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {(members ?? []).map((m) => {
                    const inGroup = ids.has(m.id);
                    if (!isAdmin && !inGroup) return null;
                    return (
                      <li key={m.id}>
                        {isAdmin ? (
                          <form action={toggleMembership}>
                            <input type="hidden" name="group_id" value={g.id} />
                            <input type="hidden" name="user_id" value={m.id} />
                            <Button size="sm" variant={inGroup ? "default" : "outline"} aria-pressed={inGroup}>
                              {m.full_name}
                            </Button>
                          </form>
                        ) : (
                          <span className="rounded-md bg-neutral-100 px-2 py-1 text-sm">{m.full_name}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {isAdmin ? (
            <form action={createGroup} className="flex max-w-sm gap-2">
              <Input name="name" placeholder="Neue Gruppe, z. B. Hydraulik" aria-label="Gruppenname" required maxLength={80} />
              <Button type="submit">Anlegen</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("assetTypes")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {(assetTypes ?? []).length === 0 ? <p className="text-sm text-neutral-600">{t("noAssetTypes")}</p> : null}
          <ul className="flex flex-wrap gap-2" data-testid="asset-types">
            {(assetTypes ?? []).map((at) => (
              <li key={at.id} className="flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-1 text-sm">
                <AssetIcon icon={at.icon} />
                {at.name}
              </li>
            ))}
          </ul>
          {canManageMasterdata ? (
            <form action={createAssetType} className="flex max-w-sm gap-2">
              <Input name="name" placeholder="Neuer Typ, z. B. Pumpe" aria-label="Anlagentyp" required maxLength={60} />
              <Button type="submit">{t("addAssetType")}</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
