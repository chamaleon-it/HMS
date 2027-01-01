"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import toast from "react-hot-toast";
import api from "@/lib/axios";

import usePrint from "./usePrint";
import PrintReceipt from "./PrintReceipt";
import { useBillCalculations } from "./hooks/useBillCalculations";
import { getOrderItemUnitPrice } from "../interface";

// Sub-components
import { BillHeader } from "./components/BillHeader";
import { LineItemsTable } from "./components/LineItemsTable";
import { PaymentSection } from "./components/PaymentSection";
import { BillSummary } from "./components/BillSummary";
import { InvoiceNotes } from "./components/InvoiceNotes";

const theme = {
  from: "#4f46e5",
  to: "#ec4899",
  accent: "#06b6d4",
};



export default function CreateBill({
  billingMutate,
  pharmacyBilling,
  editingBillId,
  onEditComplete,
}: {
  billingMutate: () => void;
  editingBillId?: string | null;
  onEditComplete?: () => void;
  pharmacyBilling: {
    autoPrintAfterSave: boolean;
    defaultGst?: number | undefined;
    roundOff: boolean;
    prefix: string;
  }
}) {
  const router = useRouter();


  const defaultPayload = useMemo(() => ({
    isWalkIn: false,
    customer: { name: "", age: undefined, gender: "", phoneNumber: "", address: "" },
    patient: "",
    doctor: "",
    department: "",
    items: [],
    cash: 0,
    insurance: 0,
    online: 0,
    discount: 0,
    roundOff: pharmacyBilling.roundOff
  }), [pharmacyBilling.roundOff])


  const [item, setItem] = useState<null | string>(null);
  const itemRef = useRef<null | HTMLInputElement>(null);
  const [payload, setPayload] = useState<{
    roundOff: boolean;
    isWalkIn?: boolean;
    customer?: {
      name?: string;
      age?: number;
      gender?: string;
      phoneNumber?: string;
      address?: string;
    };
    patient: string;
    doctor: string;
    department: string;
    items: {
      name: string;
      quantity: number;
      unitPrice: number;
      gst: number;
      discount?: number;
      batchNumber?: string;
      expiryDate?: string;
      total: number;
    }[];
    cash: number;
    online: number;
    insurance: number;
    discount: number;
    payer?: string;
    policyNo?: string;
    tpa?: string;
    preAuthNo?: string;
    note?: string;
    rxId?: string;
  }>(defaultPayload);

  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [editInvoice, setEditInvoice] = useState<string | null>(null);
  const [editInvoiceDate, setEditInvoiceDate] = useState<string | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(Boolean(editingBillId));
  const [editLoadError, setEditLoadError] = useState(false);



  // ... inside component ...
  const [openCreate, setOpenCreate] = useState(false);

  const addItem = useCallback(
    (selectedName?: string, selectedPrice?: number) => {
      const nameToAdd = selectedName || item;
      const priceToAdd = selectedPrice ?? 0;

      if (!nameToAdd) {
        itemRef.current?.focus();
        return;
      }

      const existingItem = payload.items.find((it) => it.name === nameToAdd);
      if (existingItem) {
        toast.error("Item already exists.");
        // itemRef.current?.focus();
        return;
      }

      setPayload((prev) => ({
        ...prev,
        items: [
          ...prev.items,
          {
            name: nameToAdd,
            gst: pharmacyBilling.defaultGst ?? 0,
            quantity: 1,
            unitPrice: priceToAdd,
            total: calcTotal(priceToAdd, 1, pharmacyBilling.defaultGst ?? 0),
          },
        ],
      }));

      // itemRef.current?.focus();
      setItem(null);
    },
    [item, payload.items, pharmacyBilling.defaultGst]
  );



  const removeItem = useCallback(
    (name: string) => {
      setPayload((prev) => ({
        ...prev,
        items: prev.items.filter((it) => it.name !== name),
      }));
    },
    [setPayload]
  );

  const updateItem = useCallback(
    (
      itemName: string,
      patch: Partial<{
        unitPrice: number;
        quantity: number;
        discount: number;
        gst: number;
      }>
    ) => {
      setPayload((prev) => {
        const items = prev.items.map((it) => {
          if (it.name !== itemName) return it;
          const unitPrice =
            "unitPrice" in patch ? patch.unitPrice ?? 0 : it.unitPrice ?? 0;
          const quantity =
            "quantity" in patch ? patch.quantity ?? 0 : it.quantity ?? 0;
          const gst = "gst" in patch ? patch.gst ?? 0 : it.gst ?? 0;
          const total = calcTotal(unitPrice, quantity, gst, "discount" in patch ? patch.discount ?? 0 : it.discount ?? 0);
          return {
            ...it,
            ...patch,
            unitPrice,
            quantity,
            gst,
            total,
          };
        });

        return { ...prev, items };
      });
    },
    [setPayload]
  );

  const updateQty = useCallback(
    (itemName: string, quantity: number) => {
      updateItem(itemName, { quantity });
    },
    [updateItem]
  );

  const updatePrice = useCallback(
    (itemName: string, unitPrice: number) => {
      updateItem(itemName, { unitPrice });
    },
    [updateItem]
  );

  const updateGST = useCallback(
    (itemName: string, gst: number) => {
      updateItem(itemName, { gst });
    },
    [updateItem]
  );

  const { onClick, downloadPdf } = usePrint({
    onAfterPrint: () => router.push("/dashboard/pharmacy")
  });

  const {
    subtotal,
    totalGst,
    roundOffAmount,
    finalTotal,
    totalPaid,
    dueAmount
  } = useBillCalculations({
    items: payload.items,
    discount: payload.discount,
    roundOff: payload.roundOff,
    payments: {
      cash: payload.cash,
      online: payload.online,
      insurance: payload.insurance
    }
  });

  useEffect(() => {
    if (!editingBillId) return;
    let cancelled = false;
    api.get(`/billing/${editingBillId}`).then(({ data }) => {
      if (cancelled) return;
      const bill = data.data;
      setEditInvoice(bill.mrn);
      setEditInvoiceDate(bill.createdAt);
      setPayload({
        ...defaultPayload,
        isWalkIn: Boolean(bill.isWalkIn),
        customer: bill.customer ?? defaultPayload.customer,
        patient: bill.isWalkIn ? "" : (bill.patient?._id ?? ""),
        doctor: bill.doctor ?? "Self",
        items: bill.items ?? [],
        cash: bill.cash ?? 0,
        online: bill.online ?? 0,
        insurance: bill.insurance ?? 0,
        discount: bill.discount ?? 0,
        roundOff: Boolean(bill.roundOff),
        payer: bill.payer,
        policyNo: bill.policyNo,
        tpa: bill.tpa,
        preAuthNo: bill.preAuthNo,
        note: bill.note,
      });
      setSelectedPatient(bill.patient ?? bill.customer);
      setOrderPatient(bill.patient ?? bill.customer);
    }).catch(() => {
      if (!cancelled) {
        setEditLoadError(true);
        toast.error("Could not load bill for editing.");
      }
    }).finally(() => {
      if (!cancelled) setIsLoadingEdit(false);
    });
    return () => { cancelled = true; };
  }, [editingBillId, defaultPayload]);

  const updateBill = useCallback(async () => {
    if (!editingBillId) return;
    if (!payload.isWalkIn && !payload.patient) {
      toast.error("Please select a patient.");
      return;
    }
    if (!payload.items.length) {
      toast.error("Please add at least one item.");
      return;
    }
    try {
      await toast.promise(api.patch(`/billing/${editingBillId}`, {
        ...payload,
        patient: payload.isWalkIn ? undefined : payload.patient,
        customer: payload.isWalkIn ? payload.customer : undefined,
      }), {
        loading: "Updating bill...",
        success: "Bill updated successfully",
        error: (error) => error.response?.data?.message || "Failed to update bill",
      });
      billingMutate();
      onEditComplete?.();
    } catch {
      // Keep the form open so the user can correct the bill.
    }
  }, [editingBillId, payload, billingMutate, onEditComplete]);

  const generateBill = useCallback(async () => {
    if (!payload.isWalkIn && !payload.patient) {
      toast.error("Please select patient or switch to Walk-In Customer.");
      return;
    }
    if (payload.items.length === 0) {
      toast.error("Please add atleast one item.");
      return;
    }
    try {
      const payloadToSubmit = {
        ...payload,
        patient: payload.isWalkIn || !payload.patient ? undefined : payload.patient,
        cash: payload.cash - Math.max(0, totalPaid - finalTotal),
        doctor: payload.doctor || "Self",
        customer: payload.isWalkIn
          ? {
              ...payload.customer,
              name: payload.customer?.name?.trim() || "-",
            }
          : undefined,
      };
      await toast.promise(api.post("/billing", payloadToSubmit), {
        loading: "We are generating this bill.",
        success: ({ data }) => data.message,
        error: ({ response }) => response.data.message,
      });
      onClick();
      setPayload(defaultPayload);
      setSelectedPatient(null);
      billingMutate();
    } catch (error) {
      // Handle error
    }
  }, [payload, billingMutate, defaultPayload, totalPaid, finalTotal, onClick]);

  const saveBill = useCallback(async () => {
    if (!payload.isWalkIn && !payload.patient) {
      toast.error("Please select patient or switch to Walk-In Customer.");
      return;
    }
    if (payload.items.length === 0) {
      toast.error("Please add atleast one item.");
      return;
    }
    try {
      const payloadToSubmit = {
        ...payload,
        patient: payload.isWalkIn || !payload.patient ? undefined : payload.patient,
        cash: payload.cash - Math.max(0, totalPaid - finalTotal),
        doctor: payload.doctor || "Self",
        customer: payload.isWalkIn
          ? {
              ...payload.customer,
              name: payload.customer?.name?.trim() || "-",
            }
          : undefined,
      };
      await toast.promise(api.post("/billing", payloadToSubmit), {
        loading: "Saving bill...",
        success: ({ data }) => data.message,
        error: ({ response }) => response.data.message,
      });
      setPayload(defaultPayload);
      setSelectedPatient(null);
      billingMutate();
      router.push("/dashboard/pharmacy");
    } catch (error) {
      // Handle error
    }
  }, [payload, billingMutate, defaultPayload, router, totalPaid, finalTotal]);


  const [orderPatient, setOrderPatient] = useState<{ _id?: string, mrn?: string, name: string, isWalkIn?: boolean } | undefined>(undefined);

  useEffect(() => {
    if (editingBillId) return;
    const urlParams = new URLSearchParams(window.location.search);
    const orderMrn = urlParams.get("mrn");

    if (!orderMrn) return;

    setPayload((prev) => ({
      ...prev,
      rxId: orderMrn,
    }));

    api
      .get<{
        data: {
          items: any[];
          discount: number;
          patient: any;
          doctor: any;
          isWalkIn?: boolean;
          customer?: any;
        };
      }>(`/pharmacy/orders/single?q=${orderMrn}`)
      .then(({ data }) => {

        const itemsFromApi: {
          name: string;
          quantity: number;
          unitPrice: number;
          discount: number;
          gst: number;
          total: number;
        }[] = data.data.items.map(item => {
          const unitPrice = getOrderItemUnitPrice(item);
          return {
            name: item.name.name,
            quantity: item.quantity,
            unitPrice: unitPrice,
            discount: 0,
            gst: 0,
            total: item.quantity * unitPrice,
          };
        });

        // 🔹 Remove duplicates by `name`
        const uniqueItems = Array.from(
          new Map<string, {
            name: string;
            quantity: number;
            unitPrice: number;
            discount: number;
            gst: number;
            total: number;
          }>(
            itemsFromApi.map(item => [item.name, { ...item }])
          ).values()
        );

        const isWalkInOrder = Boolean(data.data.isWalkIn || !data.data.patient?._id);

        setPayload((prev) => ({
          ...prev,
          items: uniqueItems,
          discount: (data.data.discount ?? 0),
          cash: 0,
          insurance: 0,
          online: 0,
          isWalkIn: isWalkInOrder,
          customer: data.data.customer || (isWalkInOrder ? { name: data.data.patient?.name } : undefined),
          patient: isWalkInOrder ? "" : (data.data.patient?._id || ""),
          doctor: data.data.doctor?.name || "Self",
          department: data.data.doctor?.specialization || "",
        }));

        const custOrPatient = isWalkInOrder
          ? {
              name: (data.data.customer?.name && data.data.customer.name !== "Walk-In Customer")
                ? data.data.customer.name
                : (data.data.patient?.name && data.data.patient.name !== "Walk-In Customer")
                  ? data.data.patient.name
                  : "-",
              isWalkIn: true,
              age: data.data.customer?.age,
              phoneNumber: data.data.customer?.phoneNumber,
              address: data.data.customer?.address,
            }
          : data.data.patient;

        setOrderPatient(custOrPatient);
        setSelectedPatient(custOrPatient);
      });
  }, [editingBillId]);





  return (
    <div className="space-y-4">
      {editingBillId && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
          <span className="font-semibold text-indigo-900">Editing invoice {editInvoice ?? "..."}</span>
          <button type="button" onClick={onEditComplete} className="text-sm font-medium text-indigo-700 hover:text-indigo-900">Cancel</button>
        </div>
      )}
      {isLoadingEdit ? <div className="py-16 text-center text-slate-500">Loading bill...</div> : editLoadError ? <div className="py-16 text-center text-rose-600">Could not load this bill. Please return to the list and try again.</div> : <>
      <BillHeader
        theme={theme}
        invoiceDate={editInvoiceDate ?? undefined}
        payload={payload}
        setPayload={setPayload}
        orderPatient={orderPatient}
        selectedPatient={selectedPatient}
        setSelectedPatient={setSelectedPatient}
        openCreate={openCreate}
        setOpenCreate={setOpenCreate}
      />


      <div className="flex flex-col gap-4 relative z-0 print:hidden">

        <div className="w-full space-y-4">
          <LineItemsTable
            payload={payload}
            updateQty={updateQty}
            updatePrice={updatePrice}
            updateGST={updateGST}
            removeItem={removeItem}
            addItem={addItem}
            item={item}
            setItem={setItem}
            itemRef={itemRef}
            PrimaryButton={PrimaryButton}
          />

          <PaymentSection payload={payload} setPayload={setPayload} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col h-full">
            <InvoiceNotes payload={payload} setPayload={setPayload} />
          </div>

          <div className="lg:col-span-4 h-full">
            <BillSummary
              subtotal={subtotal}
              totalGst={totalGst}
              roundOffAmount={roundOffAmount}
              finalTotal={finalTotal}
              totalPaid={totalPaid}
              dueAmount={dueAmount}
              payload={payload}
              saveBill={editingBillId ? updateBill : saveBill}
              generateBill={generateBill}
              onPrint={onClick}
              downloadPdf={downloadPdf}
              PrimaryButton={PrimaryButton}
              editMode={Boolean(editingBillId)}
            />
          </div>
        </div>
      </div>

      {/* Printable Receipt Component */}
      <PrintReceipt
        payload={payload}
        patient={selectedPatient}
        invoiceDetails={{
          prefix: pharmacyBilling.prefix,
          roundOffAmount: roundOffAmount,
          subtotal: subtotal,
          totalGst: totalGst,
          grandTotal: finalTotal
        }}
      />
      </>}
    </div >
  );
}

const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement>
> = ({ className = "", children, ...rest }) => (
  <button
    {...rest}
    className={`rounded-lg px-4 py-2 text-sm font-semibold text-white shadow hover:brightness-110 active:scale-[0.99] ${className}`}
    style={{
      backgroundImage: `linear-gradient(135deg, ${theme.from}, ${theme.to})`,
    }}
  >
    {children}
  </button>
);

const calcTotal = (
  unitPrice: number = 0,
  quantity: number = 0,
  gstPct: number = 0,
  discount: number = 0
) => {
  const base = unitPrice * quantity - discount;
  const gstAmount = base * (gstPct / 100);
  return Math.round((base + gstAmount) * 100) / 100;
};
