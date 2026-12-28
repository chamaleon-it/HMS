import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fDate } from "@/lib/fDateAndTime";
import React from "react";
import useSWR from "swr";
import ConsultationDetails from "./ConsultationDetails";
import { Badge } from "@/components/ui/badge";
import api from "@/lib/axios";
import toast from "react-hot-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function History({ patientId }: { patientId: string }) {
  const {
    data: consultingData,
    isLoading,
    error,
    mutate,
  } = useSWR<{ message: string; data: Consultations[] }>(
    `/consultings/patient/${patientId}`
  );

  const [open, setOpen] = React.useState(false);
  const [selectedRow, setSelectedRow] = React.useState<Consultations | null>(null);
  const [rowToDelete, setRowToDelete] = React.useState<Consultations | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const consultations = consultingData?.data ?? [];

  async function deleteConsultation() {
    if (!rowToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await api.delete(`/consultings/${rowToDelete._id}`);
      await mutate();
      if (selectedRow?._id === rowToDelete._id) {
        setOpen(false);
        setSelectedRow(null);
      }
      setRowToDelete(null);
      toast.success("Consultation deleted.");
    } catch {
      toast.error("Could not delete the consultation. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      {isLoading ? <div className="mt-4">Loading history...</div> : error ? (
        <div className="mt-4 text-red-600">Could not load patient history. Please try again.</div>
      ) : (
      <Table className='rounded-2xl overflow-hidden'>
        <TableHeader>
          <TableRow className='bg-(--color-synapse-dark) hover:bg-(--color-synapse-dark)'>
            <TableHead className='text-white'>SL</TableHead>
            <TableHead className='text-white'>Date</TableHead>
            <TableHead className='text-white'>Doctor</TableHead>
            <TableHead className='text-white'>Medicine</TableHead>
            <TableHead className='text-white'>Diagnosis</TableHead>
            <TableHead className='text-white'>Notes</TableHead>
            <TableHead className='text-white'>Action</TableHead>

          </TableRow>
        </TableHeader>
        <TableBody>
          {consultations.length === 0 && (
            <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No consultations recorded.</TableCell></TableRow>
          )}
          {
            consultations?.map((consulting, index) => (
              <TableRow key={consulting._id}>
                <TableCell>{String(index + 1).padStart(2, '0')}</TableCell>
                <TableCell>
                  {fDate(consulting.createdAt)}
                </TableCell>
                <TableCell>
                  {consulting.doctor?.name || "—"}
                </TableCell>

                <TableCell className="max-w-75">
                  <div className="flex flex-wrap gap-1">
                    {consulting.medicines?.map((m, i) => (
                      <Badge
                        key={m._id ?? i}
                        variant="secondary"
                        className="font-normal text-xs whitespace-nowrap"
                      >
                        {m.referralName || (typeof m.name === "object" ? m.name?.name : (m.name || "Outside Medicine"))}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  {consulting.consultationNotes.diagnosis}
                </TableCell>
                <TableCell className="max-w-75 whitespace-pre-wrap break-words">
                  {consulting.examinationNote?.otherNotes?.trim() || "—"}
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    className="ml-2"
                    onClick={() => {
                      setSelectedRow(consulting)
                      setOpen(true)
                    }}
                  >
                    View
                  </Button>
                  <Button variant="outline" className="ml-2 text-red-600" onClick={() => setRowToDelete(consulting)}>
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))
          }
        </TableBody>

      </Table>
      )}
      <AlertDialog open={Boolean(rowToDelete)} onOpenChange={(open) => { if (!open && !isDeleting) setRowToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete consultation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will hide the consultation and its notes from patient history. The record will remain in the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={isDeleting} onClick={(event) => { event.preventDefault(); void deleteConsultation(); }} className="bg-red-600 text-white hover:bg-red-700">
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ConsultationDetails
        selectedRow={selectedRow}
        open={open}
        onOpenChange={setOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

export interface Consultations {
  _id: string;
  patient: Patient;
  appointment: Appointment;
  doctor: Doctor;
  consultationNotes: ConsultationNotes;
  examinationNote: ExaminationNote;
  medicines: Medicine[];
  medicalParameters?: {
    sleep?: string;
    bowelMovement?: string;
    urineMovement?: string;
    appetite?: string;
    digestiveSystem?: string | string[] | null;
  };
  therapy?: string;
  therapyNotes?: string;
  procedure?: any;
  procedureNotes?: string;
  advice: string;
  followUp: Date;
  test: Test[];
  consultationType?: string;
  chiefComplaints?: {
    complaints?: string[];
    other?: string;
    duration?: string;
    painScore?: number;
  };
  lifestyle?: {
    sleep?: string;
    bowel?: string;
    appetite?: string;
    stress?: string;
    exercise?: string;
    smoking?: string;
    alcohol?: string;
    micturition?: string;
  };
  acupunctureAssessment?: {
    clinicalDiagnosis?: string;
    treatmentPrinciple?: string;
  };
  treatmentPlan?: {
    sessions?: string;
    frequency?: string;
    homeCare?: string[];
  };
  medicalHistoryDetails?: {
    medHistory?: string[];
    otherMedHistory?: string;
    currentMedications?: string;
    allergies?: string;
  };
  acupunctureExamination?: {
    bp?: string;
    pulse?: string;
    tenderness?: string;
    rom?: string;
    posture?: string;
    specialFindings?: string;
  };
  followUpDetails?: {
    nextAppt?: Date;
    feedback?: string;
    additionalNotes?: string;
    signature?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface Appointment {
  _id: string;
  patient: string;
  doctor: string;
  createdBy: string;
  method: string;
  date: Date;
  notes: string;
  internalNotes: string;
  type: string;
  status: string;
  isPaid: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConsultationNotes {
  presentHistory: string;
  pastHistory: string;
  diagnosis: string;
  _id: string;
}

export interface Doctor {
  _id: string;
  name: string;
  email: string;
  specialization: string;
}

export interface ExaminationNote {
  hr: string;
  bp: string;
  spo2: string;
  temp: string;
  rs: string;
  cvs: string;
  pa: string;
  cns: string;
  le?: string;
  otherNotes: string;
  _id: string;
  tempUnit: string;
}

export interface Medicine {
  name?: {
    name: string;
    _id: string;
  } | string | null;
  referralName?: string;
  isCustom?: boolean;
  dosage: string;
  frequency: string;
  food: string;
  duration: string;
  _id?: string;
}

export interface Patient {
  _id: string;
  name: string;
  phoneNumber: string;
  email: string;
  gender: string;
  dateOfBirth: Date;
  conditions: string[];
  blood: string;
  allergies: string;
  address: string;
  notes: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Test {
  name: {
    name: string;
    type?: "Lab" | "Imaging" | string;
    code?: string;
  }[];
  panels?: string[];
  date: Date;
  lab: string;
  slot: string;
  priority: string;
  _id: string;
}
