import useImageRead, { IMAGE_ACCEPT } from "../../hooks/useImageRead";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CalendarDays,
  Mail,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext.jsx";
import useAsync from "../../hooks/useAsync";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import authApi from "../../services/api/authApi";
import Avatar from "../../components/ui/Avatar.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../../components/ui/Card.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { FormField, TextInput } from "../../components/ui/FormField.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { formatDate } from "../../utils/date";

const PHONE_PATTERN = /^\+?[0-9\s().-]{7,24}$/;

function InfoItem({ label, value, icon: Icon }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      {Icon && (
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-teal">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-soft">{label}</p>
        <p className="mt-0.5 break-words text-sm text-ink">
          {value || "Not available"}
        </p>
      </div>
    </div>
  );
}

function roleLabel(role) {
  return role ? `${role[0]}${role.slice(1).toLowerCase()}` : "Not available";
}

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const {
    data: profile,
    loading,
    error,
    reload,
    setData,
  } = useAsync(() => authApi.getCurrentUser(), [user?.id]);
  const [draft, setDraft] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!profile) return;
    setDraft({
      name: profile.name || "",
      phone: profile.phone || "",
      profilePhoto: profile.profilePhoto || "",
    });
  }, [profile]);

  const dirty = Boolean(
    profile &&
    draft &&
    (draft.name !== (profile.name || "") ||
      draft.phone !== (profile.phone || "") ||
      draft.profilePhoto !== (profile.profilePhoto || "")),
  );
  useUnsavedChanges(dirty && !saving);

  function updateDraft(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: "" }));
  }

  const photoRead = useImageRead(1);
  function handlePhotoChange(event) {
    setPhotoError("");
    photoRead.read(
      event,
      (data) => updateDraft("profilePhoto", data),
      setPhotoError,
    );
  }

  function validate() {
    const next = {};
    const name = draft.name.trim();
    const phone = draft.phone.trim();
    if (name.length < 2 || name.length > 80) {
      next.name = "Enter a name between 2 and 80 characters.";
    }
    if (
      phone &&
      (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, "").length < 7)
    ) {
      next.phone = "Enter a valid phone number.";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (photoRead.reading) return;
    if (!validate()) return;
    setSaving(true);
    try {
      const updated = await updateProfile({
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        profilePhoto: draft.profilePhoto || "",
      });
      setData(updated);
      setDraft({
        name: updated.name || "",
        phone: updated.phone || "",
        profilePhoto: updated.profilePhoto || "",
      });
      setFieldErrors({});
      setPhotoError("");
      toast.success("Profile updated.");
    } catch (saveError) {
      toast.error(saveError.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader
          title="Profile"
          description="View and update your account information."
        />
        <Card>
          <CardBody>
            <p className="text-sm text-ink-soft" role="status">
              Loading profile…
            </p>
          </CardBody>
        </Card>
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader
          title="Profile"
          description="View and update your account information."
        />
        <EmptyState
          icon={UserRound}
          title="Profile could not be loaded"
          message={error.message || "Please try again."}
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        />
      </>
    );
  }

  if (!profile || !draft) {
    return (
      <>
        <PageHeader
          title="Profile"
          description="View and update your account information."
        />
        <EmptyState
          icon={UserRound}
          title="Profile unavailable"
          message="No account information was found."
        />
      </>
    );
  }

  const infoItems = [
    { label: "Email address", value: profile.email, icon: Mail },
    { label: "Role", value: roleLabel(profile.role), icon: ShieldCheck },
    {
      label: "Account created",
      value: profile.createdAt
        ? formatDate(profile.createdAt)
        : "Not available",
      icon: CalendarDays,
    },
  ];

  if (profile.role === ROLES.STUDENT) {
    infoItems.push(
      { label: "Student ID", value: profile.studentId || "Not available" },
      { label: "Course / program", value: profile.course || "Not available" },
    );
  } else if (profile.role === ROLES.STAFF) {
    infoItems.push(
      { label: "Department", value: profile.departmentName || "Not available" },
      { label: "Designation", value: profile.designation || "Not available" },
    );
  }

  return (
    <>
      <PageHeader
        title="Profile"
        description="View your account details and update the information you can edit."
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card>
          <CardHeader
            title="Account information"
            subtitle="Protected account fields are read-only."
          />
          <CardBody>
            <div className="mb-5 flex items-center gap-4">
              <Avatar name={profile.name} src={draft.profilePhoto} size="xl" />
              <div className="min-w-0">
                <h2 className="break-words text-lg font-semibold text-ink">
                  {profile.name}
                </h2>
                <p className="text-sm text-ink-soft">
                  {roleLabel(profile.role)} account
                </p>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {infoItems.map((item) => (
                <InfoItem key={item.label} {...item} />
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Edit profile"
            subtitle="Role and email address cannot be changed here."
          />
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar
                  name={draft.name || profile.name}
                  src={draft.profilePhoto}
                  size="xl"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    disabled={photoRead.reading || saving}
                    onChange={handlePhotoChange}
                    className="sr-only"
                    aria-label="Choose profile photo"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span role="status">
                      {photoRead.reading ? "Reading..." : "Choose photo"}
                    </span>
                  </Button>
                  {draft.profilePhoto && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setPhotoError("");
                        updateDraft("profilePhoto", "");
                      }}
                      disabled={photoRead.reading || saving}
                      aria-label="Remove profile photo"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </div>
                {photoError && (
                  <div
                    className="flex w-full items-center justify-between gap-2 text-xs text-red-600"
                    role="alert"
                  >
                    <p>{photoError}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPhotoError("")}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>

              <FormField
                label="Full name"
                htmlFor="profile-name"
                required
                error={fieldErrors.name}
              >
                <TextInput
                  id="profile-name"
                  autoComplete="name"
                  value={draft.name}
                  error={fieldErrors.name}
                  onChange={(event) => updateDraft("name", event.target.value)}
                />
              </FormField>

              <FormField
                label="Phone number"
                htmlFor="profile-phone"
                error={fieldErrors.phone}
              >
                <TextInput
                  id="profile-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Not provided"
                  value={draft.phone}
                  error={fieldErrors.phone}
                  onChange={(event) => updateDraft("phone", event.target.value)}
                />
              </FormField>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={saving}
                  disabled={!dirty || photoRead.reading}
                >
                  Save changes
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
