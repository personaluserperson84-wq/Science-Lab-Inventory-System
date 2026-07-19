import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings as SettingsIcon, Save, KeyRound, Info, Shield } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  useGetSettings,
  useUpdateSettings,
  useChangePassword,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const settingsSchema = z.object({
  schoolName: z.string().min(1, "School name is required"),
  logoUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settingsData, isLoading } = useGetSettings();
  const updateSettingsMutation = useUpdateSettings();
  const changePasswordMutation = useChangePassword();

  const settingsForm = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: { schoolName: "", logoUrl: "" },
  });

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (settingsData) {
      settingsForm.reset({
        schoolName: settingsData.schoolName,
        logoUrl: settingsData.logoUrl || "",
      });
    }
  }, [settingsData]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSettingsSubmit = (values: z.infer<typeof settingsSchema>) => {
    updateSettingsMutation.mutate(
      { data: values },
      {
        onSuccess: () => {
          toast({ title: "Settings saved", description: "Your changes have been applied." });
          queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        },
        onError: () =>
          toast({ variant: "destructive", title: "Failed to save settings" }),
      }
    );
  };

  const onPasswordSubmit = (values: z.infer<typeof passwordSchema>) => {
    changePasswordMutation.mutate(
      { data: { currentPassword: values.currentPassword, newPassword: values.newPassword } },
      {
        onSuccess: () => {
          toast({ title: "Password changed", description: "Your password has been updated." });
          passwordForm.reset();
        },
        onError: (err: unknown) => {
          const e = err as { error?: string };
          toast({
            variant: "destructive",
            title: "Failed to change password",
            description: e?.error || "Check your current password and try again.",
          });
        },
      }
    );
  };

  const logoUrl = settingsForm.watch("logoUrl");

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-0.5 text-sm">
          Manage system configuration and administrator credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* ── System Settings ───────────────────────────────────────── */}
        <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SettingsIcon className="w-4 h-4 text-primary" />
              System Configuration
            </CardTitle>
            <CardDescription>Update your institution's details.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : (
              <Form {...settingsForm}>
                <form
                  onSubmit={settingsForm.handleSubmit(onSettingsSubmit)}
                  className="space-y-4"
                >
                  <FormField
                    control={settingsForm.control}
                    name="schoolName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>School / Institution Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Rizal High School"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={settingsForm.control}
                    name="logoUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Logo URL</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://example.com/logo.png"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <Info size={11} className="shrink-0" />
                          Paste a public URL to your school logo image.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Logo preview */}
                  {logoUrl && (
                    <div className="mt-1 p-4 border border-border/40 rounded-xl bg-white dark:bg-white/5 flex items-center justify-center min-h-[80px]">
                      <img
                        src={logoUrl}
                        alt="Logo preview"
                        className="max-h-16 max-w-full object-contain"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full rounded-xl gap-2"
                    disabled={updateSettingsMutation.isPending}
                  >
                    <Save size={15} />
                    {updateSettingsMutation.isPending ? "Saving…" : "Save Settings"}
                  </Button>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>

        {/* ── Security / Password ───────────────────────────────────── */}
        <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="w-4 h-4 text-primary" />
              Security
            </CardTitle>
            <CardDescription>Update the administrator password.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Current user pill */}
            {isLoading ? (
              <Skeleton className="h-16 w-full rounded-xl" />
            ) : (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-primary/5 border border-primary/15">
                <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                  <KeyRound size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Administrator account</p>
                  <p className="text-base font-bold text-primary leading-tight">
                    {settingsData?.adminUsername}
                  </p>
                </div>
              </div>
            )}

            <Form {...passwordForm}>
              <form
                onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={passwordForm.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="current-password"
                          className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={passwordForm.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder="Min. 6 characters"
                          className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={passwordForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm New Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  variant="outline"
                  className="w-full rounded-xl border-primary/40 text-primary hover:bg-primary/10 gap-2"
                  disabled={changePasswordMutation.isPending}
                >
                  <KeyRound size={15} />
                  {changePasswordMutation.isPending ? "Changing…" : "Change Password"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>

      {/* ── System Info ───────────────────────────────────────────── */}
      <Card className="bg-white/40 dark:bg-white/3 backdrop-blur-xl border-white/20 dark:border-white/8 shadow-sm">
        <CardContent className="p-4 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            {[
              { label: "System", value: "Science Lab IMS" },
              { label: "Version", value: "2.0.0" },
              { label: "Database", value: "PostgreSQL" },
              { label: "Auth", value: "Session-based" },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{label}</p>
                <p className="font-semibold text-foreground mt-0.5">{value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
