import { useState } from "react";
import { ModalActions, ModalCancelButton, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { PRACTICE_STAFF_ROLES, type PracticeStaffRole } from "@/utilities/constants/practice-staff-roles";

type StaffRoleCheckboxesProps = {
  idPrefix: string;
  value: readonly string[];
  onChange: (roles: PracticeStaffRole[]) => void;
  disabled?: boolean;
};

export function StaffRoleCheckboxes({ idPrefix, value, onChange, disabled = false }: StaffRoleCheckboxesProps) {
  function toggle(role: PracticeStaffRole, checked: boolean) {
    const next = PRACTICE_STAFF_ROLES.map((r) => r.value).filter((r) =>
      r === role ? checked : value.includes(r),
    );
    onChange(next);
  }

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {PRACTICE_STAFF_ROLES.map((role) => {
        const id = `${idPrefix}-${role.value}`;
        return (
          <label key={role.value} htmlFor={id} className="flex items-center gap-2 text-sm">
            <input
              id={id}
              type="checkbox"
              className="size-4 accent-medicore-teal"
              checked={value.includes(role.value)}
              disabled={disabled}
              onChange={(event) => toggle(role.value, event.target.checked)}
            />
            {role.label}
          </label>
        );
      })}
    </div>
  );
}

type EditStaffRolesDialogProps = {
  memberName: string;
  initialRoles: readonly string[];
  pending?: boolean;
  error?: string;
  onSave: (roles: PracticeStaffRole[]) => void;
  onCancel: () => void;
};

/** Mount only while open so the checkboxes start from `initialRoles` each time. */
export function EditStaffRolesDialog({
  memberName,
  initialRoles,
  pending = false,
  error,
  onSave,
  onCancel,
}: EditStaffRolesDialogProps) {
  const [roles, setRoles] = useState<PracticeStaffRole[]>(() =>
    PRACTICE_STAFF_ROLES.map((r) => r.value).filter((r) => initialRoles.includes(r)),
  );

  return (
    <ModalDialog
      title="Edit roles"
      description={`Choose what ${memberName} does in this practice. They can do anything any of their roles allows.`}
      onClose={onCancel}
      dismissible={!pending}
    >
      <StaffRoleCheckboxes idPrefix="edit-role" value={roles} onChange={setRoles} disabled={pending} />
      {roles.length === 0 && <p className="mt-2 text-sm text-medicore-blue">Select at least one role.</p>}
      {error && <p className="mt-2 text-sm text-medicore-blue">{error}</p>}
      <ModalActions>
        <ModalCancelButton onClick={onCancel} disabled={pending} />
        <Button type="button" onClick={() => onSave(roles)} disabled={pending || roles.length === 0}>
          Save
        </Button>
      </ModalActions>
    </ModalDialog>
  );
}
