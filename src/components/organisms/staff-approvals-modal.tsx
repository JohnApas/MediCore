import { ModalDialog } from "@/components/molecules/modal-dialog";
import { PendingInvitationsCard } from "@/app/practices/PendingInvitationsCard";

type StaffApprovalsModalProps = {
  onClose: () => void;
};

export function StaffApprovalsModal({ onClose }: StaffApprovalsModalProps) {
  return (
    <ModalDialog title="Approvals" onClose={onClose} size="lg">
      <PendingInvitationsCard embedded />
    </ModalDialog>
  );
}
