"use client";

import React, { useState, useEffect, useRef, ChangeEvent } from "react";
import {
  DataTable,
  DataTableFilterMeta,
} from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import {
  getExtensionData,
  getMaxItemPosition,
  getMaxExternalQueuePosition,
  getStatusInternalData,
  getWorkqueueData,
  getStatusExternalData,
  getStatusSortOrder,
} from "@/lib/supabase/fetch-data";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { formatLocalizedDate, formatLocalizedDateTime, formatDateForInput, convertInputDateToUTC, getCurrentUTC } from "@/utils/utils";
import { InputText } from "primereact/inputtext";
import { Dropdown, DropdownChangeEvent } from "primereact/dropdown";
import WorkqueueToolbar from "./toolbar";
import HistoryPanel from "./history";
import { Button } from "primereact/button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "primereact/skeleton";
import { Toast } from "primereact/toast";
import { Editor } from "primereact/editor";
import { classNames } from "primereact/utils";
import { Dialog } from "primereact/dialog";
import { FilterMatchMode } from "primereact/api";

// Confirm / dismiss pair used by the bulk-status dialog and the notes editor.
const PRIMARY_PILL = buttonVariants({
  variant: "brand",
  size: "sm",
  className:
    "rounded-full px-4 transition-colors hover:!border-app-accent hover:!bg-app-accent hover:![background-image:none] hover:!text-app-panel hover:!shadow-lg",
});
const CANCEL_PILL = buttonVariants({
  variant: "ghost",
  size: "sm",
  className:
    "rounded-full border border-current bg-app-panel px-4 font-semibold text-app-muted shadow-none hover:border-app-muted hover:bg-app-muted hover:text-app-panel",
});

interface WorkqueueProps {
  userId: string;
  accountId: number;
  selectedItemId?: string;
}

interface WorkqueueItem {
  id: string ;
  position: number | null;
  external_queue_position: number | null;
  received_at: Date;
  last_updated_at: Date;
  last_updated_by: string;
  identifier: string | null;
  status_id: number;
  extension_date_id: number | null;
  return_year: number;
  account_id: number;
  [key: string]: any; // Allow extra properties
}

export default function WorkqueueTable({ userId, accountId, selectedItemId }: WorkqueueProps) {
  // UI element states
  const [loading, setLoading] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  // user id -> first name, for "Last updated ... by <name>"
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("profiles")
      .select("id, first_name")
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        setMemberNames(Object.fromEntries(data.map((m) => [m.id, m.first_name])));
      });
    return () => { cancelled = true; };
  }, [accountId]);
  // The table fills whatever space is left under the toolbar. The virtual
  // scroller needs a pixel height, so measure the card that holds it.
  const [tableCard, setTableCard] = useState<HTMLDivElement | null>(null);
  const [tableHeight, setTableHeight] = useState(0);
  useEffect(() => {
    if (!tableCard) return;
    const ro = new ResizeObserver(([entry]) => setTableHeight(Math.floor(entry.contentRect.height)));
    ro.observe(tableCard);
    return () => ro.disconnect();
  }, [tableCard]);
  // Data elements
  let emptyItem: WorkqueueItem = {
    id: "",
    position: null,
    external_queue_position: null,
    received_at: getCurrentUTC(),
    last_updated_at: getCurrentUTC(),
    last_updated_by: userId,
    identifier: "",
    status_id: 1,
    extension_date_id: null,
    return_year: new Date().getFullYear() - 1,
    account_id: accountId,
    notes: "",
  };
  const [item, setItem] = useState<WorkqueueItem>(emptyItem);
  const [items, setItems] = useState<WorkqueueItem[]>([]);
  const [itemDialog, setItemDialog] = useState<boolean>(false);
  const [deleteItemDialog, setDeleteItemDialog] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);    
  const [expandedRows, setExpandedRows] = useState<any>(null);
  const [editingValues, setEditingValues] = useState<{[key: string]: any}>({});
  const [statusColors, setStatusColors] = useState<
    Record<
      number,
      | "success"
      | "info"
      | "secondary"
      | "contrast"
      | "warning"
      | "danger"
      | null
      | undefined
    >
  >({});
  const [statusInternalNames, setStatusInternalNames] = useState<Record<number, string>>({});
  // Stable global status names: logic compares these, since display names are customizable per org.
  const [statusKeys, setStatusKeys] = useState<Record<number, string>>({});
  // Staff-facing status descriptions set by the org admin (Admin > Settings).
  const [statusDescriptions, setStatusDescriptions] = useState<Record<number, string>>({});
  const [statusExternalNames, setStatusExternalNames] = useState<Record<number, string>>({});
  // status id -> workflow position (statuses.sort_order); drives the Client View progress tracker.
  const [statusSortOrders, setStatusSortOrders] = useState<Record<number, number>>({});
  // Which side card is showing next to the Internal View (toggled by the side tabs).
  // Bulk selection (checkbox column) and the pending bulk change awaiting confirmation.
  const [selectedItems, setSelectedItems] = useState<WorkqueueItem[]>([]);
  const [bulkStatus, setBulkStatus] = useState<number | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<number | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [sidePanel, setSidePanel] = useState<"client" | "history" | null>("client");
  const clientViewOpen = sidePanel === "client";
  const [completedStatusId, setCompletedStatusId] = useState<number>(10);
  const [extendedStatusId, setExtendedStatusId] = useState<number>(5);
  const [receivedStatusId, setReceivedStatusId] = useState<number | null>(1);
  const [extensions, setExtensions] = useState<Record<number, string>>({});
  const [isIdentifierAvailable, setIsIdentifierAvailable] =
    useState<boolean>(true);
  const [returnYears, setReturnYears] = useState<number[]>([]); // empty = all years
  const [clientMessages, setClientMessages] = useState<Record<string, string>>({});
  const [accountSubdomain, setAccountSubdomain] = useState<string>("");
  const toast = useRef<Toast>(null);
  // Initialize the Supabase client on the client side
  const supabase = createClient();

  // Fetch account subdomain
  const fetchAccountSubdomain = async () => {
    try {
      const { data, error } = await supabase
        .from("accounts")
        .select("subdomain")
        .eq("id", accountId)
        .single();
      
      if (error) {
        throw error;
      }
      
      if (data?.subdomain) {
        setAccountSubdomain(data.subdomain);
      }
    } catch (error) {
      console.error("Error fetching account subdomain:", error);
    }
  };

  // Fetch client message for specific item
  const fetchClientMessage = async (identifier: string, returnYear: number) => {
    if (!accountSubdomain || !identifier) return;
    
    try {
      const { data, error } = await supabase.rpc("get_status_by_identifier", {
        subdomain: accountSubdomain,
        return_year: returnYear,
        four_digit_number: identifier,
      });

      if (error) {
        throw error;
      }

      const itemKey = `${identifier}-${returnYear}`;
      setClientMessages(prev => ({
        ...prev,
        [itemKey]: data || "No message available"
      }));
    } catch (error) {
      console.error("Error fetching client message:", error);
      const itemKey = `${identifier}-${returnYear}`;
      setClientMessages(prev => ({
        ...prev,
        [itemKey]: "Error loading message"
      }));
    }
  };

  // Fetch data once the component mounts
  useEffect(() => {
    async function fetchData() {
      try {
        let [
          workqueueData,
          { colorMap: statusInternalColorData, nameMap: statusInternalNameData, keyMap: statusKeyData, descriptionMap: statusDescriptionData },
          { colorMap: statusExternalColorData, nameMap: statusExternalNameData },
          extensionData,
          sortOrderData,
        ] = await Promise.all([
          getWorkqueueData(),
          getStatusInternalData(accountId),
          getStatusExternalData(accountId),
          getExtensionData(),
          getStatusSortOrder(),
        ]);

        if (workqueueData) setItems(workqueueData);
        if (statusInternalColorData) setStatusColors(statusInternalColorData);
        if (statusInternalNameData) setStatusInternalNames(statusInternalNameData);
        if (statusKeyData) setStatusKeys(statusKeyData);
        if (statusDescriptionData) setStatusDescriptions(statusDescriptionData);
        if (statusExternalNameData) setStatusExternalNames(statusExternalNameData);
        if (extensionData) setExtensions(extensionData);
        if (sortOrderData) setStatusSortOrders(sortOrderData);

        // Fetch account subdomain
        await fetchAccountSubdomain();

      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);


  const [globalFilterValue, setGlobalFilterValue] = useState<string>("");
  const [filters, setFilters] = useState<DataTableFilterMeta>({
    global: { value: null, matchMode: FilterMatchMode.CONTAINS },
  });
  // Ids of items whose identifier used to match the search (from the audit trail).
  const [historyMatchIds, setHistoryMatchIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const term = globalFilterValue.trim();
    const lower = term.toLowerCase();
    const direct = items.some((i) => (i.identifier ?? "").toLowerCase().includes(lower) || (i.notes ?? "").toLowerCase().includes(lower));
    if (!term || direct) { setHistoryMatchIds(new Set()); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      // Escape LIKE wildcards; drop characters that would break the or() filter syntax.
      const safe = term.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/["(),]/g, "");
      if (!safe) return;
      const { data, error } = await createClient()
        .from("workqueue_history")
        .select("workqueue_id")
        .eq("account_id", accountId)
        .eq("field_name", "identifier")
        .or(`old_value.ilike."%${safe}%",new_value.ilike."%${safe}%"`)
        .limit(200);
      if (cancelled) return;
      if (error) { console.error("Error searching identifier history:", error); return; }
      setHistoryMatchIds(new Set((data ?? []).map((r: { workqueue_id: string }) => String(r.workqueue_id))));
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalFilterValue, items, accountId]);

  const onGlobalFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFilters((prevFilters) => ({
      ...prevFilters,
      global: { ...prevFilters.global, value },
    }));
    setGlobalFilterValue(value);
  };

  // Define the column formatting
  // Status options render as the same colored tags used everywhere else.
  const statusOptionTemplate = (opt: { id: number; name: string }) => (
    <Tag value={opt.name} severity={statusColors[opt.id]} />
  );
  const statusValueTemplate = (opt: { id: number; name: string } | null, props: { placeholder?: string }) =>
    opt ? statusOptionTemplate(opt) : <span>{props.placeholder}</span>;

  // Status is changed straight from the table row; it saves on selection.
  const statusBodyTemplate = (rowData: WorkqueueItem) => (
    <Dropdown
      value={rowData.status_id}
      options={statusDropdownOptions}
      optionLabel="name"
      optionValue="id"
      onChange={(e) => changeStatus(rowData, e.value)}
      valueTemplate={() => (
        <Tag value={statusInternalNames[rowData.status_id]} severity={statusColors[rowData.status_id]} />
      )}
      itemTemplate={statusOptionTemplate}
      appendTo={typeof document !== "undefined" ? document.body : undefined}
      aria-label="Change status"
      className="!border-0 !bg-transparent !shadow-none [&_.p-dropdown-label]:!p-0 [&_.p-dropdown-trigger]:!hidden"
    />
  );

  const extensionBodyTemplate = (rowData: WorkqueueItem) => {
    if (rowData.extension_date_id) {
      return (
        <Tag value={extensions[rowData.extension_date_id]} severity="danger" />
      );
    } else {
      return <></>;
    }
  };

  const receivedDateBodyTemplate = (rowData: WorkqueueItem) => {
    return rowData.received_at
      ? formatLocalizedDate(rowData.received_at, 'short')
      : "";
  };

  const updatedDateBodyTemplate = (rowData: WorkqueueItem) => {
    return rowData.last_updated_at
      ? formatLocalizedDateTime(rowData.last_updated_at)
      : "";
  };

  const actionBodyTemplate = (rowData: WorkqueueItem) => {
    const isExpanded = expandedRows && expandedRows[rowData.id];
    return (
      <Button
        icon={isExpanded ? "pi pi-eye-slash" : "pi pi-eye"}
        rounded
        text
        onClick={() => toggleRowExpansion(rowData)}
        tooltip={isExpanded ? "Collapse" : "View Details"}
        tooltipOptions={{ position: "left" }}
      />
    );
  };

  // Listed in workflow order (statuses.sort_order), not by id; unknown order falls back to id.
  const statusDropdownOptions = Object.entries(statusInternalNames)
    .map(([id, name]) => ({
      id: Number(id), // Ensure the ID is a number
      name: name,
    }))
    .sort(
      (a, b) =>
        (statusSortOrders[a.id] ?? 1000 + a.id) - (statusSortOrders[b.id] ?? 1000 + b.id)
    );
  const extensionDropdownOptions = Object.entries(extensions).map(
    ([id, name]) => ({
      id: Number(id), // Ensure the ID is a number
      name: name,
    })
  );

  // Define the columns
  const columns: {
    field: keyof WorkqueueItem;
    header: string;
    body?: (rowData: WorkqueueItem) => React.JSX.Element | string;
  }[] = [
    { field: "position", header: "Position" },
    { field: "identifier", header: "Identifier" },
    { field: "return_year", header: "Return Year" },
    {
      field: "received_at",
      header: "Received Date",
      body: receivedDateBodyTemplate,
    },
    {
      field: "status_id",
      header: "Internal Status",
      body: statusBodyTemplate,
    },
  ];

  let dynamicColumns = columns.map((col) => (
    <Column
      key={col.field}
      columnKey={col.field as string}
      field={col.field as string}
      header={col.header}
      body={col.body}
    />
  ));

  const findIndexById = (id: string) => {
    let index = -1;

    for (let i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        index = i;
        break;
      }
    }

    return index;
  };

  const openNew = () => {
    setItem(emptyItem);
    setSubmitted(false);
    setItemDialog(true);
  };

  const hideItemDialog = () => {
    setSubmitted(false);
    setItemDialog(false);
  };

  const hideDeleteItemDialog = () => {
    setDeleteItemDialog(false);
  };

  const checkIsIdentifierAvailable = async (value: string) => {
    try {
      const { data, error } = await supabase.rpc("is_identifier_available", {
        "p_account_id": accountId,
        "p_identifier": value,
        "p_return_year": item.return_year,
      });
      setIsIdentifierAvailable(data);

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error("Error checking identifier:", error);
    }
  };

  const saveItem = async () => {
    // Validation: Ensure identifier is entered
    if (!item.identifier) {
        setSubmitted(true);
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Identifier is required",
          life: 3000,
        });
        return;
      }

    // Check identifier availability
    await checkIsIdentifierAvailable(item.identifier);
    
    // Validation: Ensure identifier is available
    if (!isIdentifierAvailable) {
        setSubmitted(true);
        toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Identifier is already in use",
        life: 3000,
        });
        return;
    }

    // Validation: Ensure extension date is selected when extended
    if (item.status_id === extendedStatusId && !item.extension_date_id) {
      setSubmitted(true);
      toast.current?.show({
        severity: "error",
        summary: "Validation Error",
        detail: "Extension date is required for Extended status",
        life: 3000,
      });
      return;
    }

    if (item.status_id === completedStatusId) {
      item.position = null;
      item.external_queue_position = null;
    } else if ((item.status_id === receivedStatusId) && (item.position = null)) {
      item.position = (await getMaxItemPosition(accountId)) + 1;
      item.external_queue_position = (await getMaxExternalQueuePosition(accountId)) + 1;
    } else if (item.position = null) {
      item.position = (await getMaxItemPosition(accountId)) + 1;
      item.external_queue_position = null;
    }

    const trimmedIdentifier = item.identifier.trim();
    const _items = [...items];
    const _item = { 
      ...item, 
      identifier: trimmedIdentifier,
      last_updated_at: getCurrentUTC(),
      last_updated_by: userId
    };

    try {
      if (item.id) {
        // Update existing item in Supabase
        const { data, error } = await supabase
          .from("workqueue")
          .update(_item)
          .eq("id", item.id)
          .select(); // Return updated record

        if (error) {
          throw error;
        }

        // Update local state
        const index = findIndexById(item.id);
        _items[index] = data[0];
      } else {
        const { id, ..._itemWithoutId } = _item;
        // Insert new item into Supabase
        const { data, error } = await supabase
          .from("workqueue")
          .insert([_itemWithoutId])
          .select(); // Return inserted record

        if (error) {
          throw error;
        }

        // Add new item to local state
        _items.push(data[0]);
      }

      // Recalculate positions
      let newPosition = 0;
      let newExternalQueuePosition = 0;
      const _reorderedItems = _items.map((item) => {
        if (item.status_id === completedStatusId) {
          return { ...item, position: null, external_queue_position: null }; // Keep position null for completed items
        }
        if (item.status_id === receivedStatusId) {
          newPosition++;
          newExternalQueuePosition++;
          return { ...item, position: newPosition, external_queue_position: newExternalQueuePosition };
        }
        newPosition++;
        return { ...item, position: newPosition, external_queue_position: null };
      });
  
      // Update positions in Supabase
      const { error: reorderError } = await supabase
        .from("workqueue") 
        .upsert(_reorderedItems);
  
      if (reorderError) {
        throw reorderError;
      }


      setIsIdentifierAvailable(true);
      setItems(_reorderedItems);
      setItemDialog(false);
      setItem(emptyItem);
      setSubmitted(false);
    } catch (error) {
      console.error("Error saving item:", error);
      
      // Check for unique constraint violation (PostgreSQL error code 23505)
      let errorMessage = "Failed to save item or update positions";
      if ((error as any)?.code === '23505' || (error as any)?.message?.includes('23505')) {
        errorMessage = "That identifier is already in use for that return year.";
      }
      
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: errorMessage,
        life: 3000,
      });
    }
  };

  const onDropdownChange = (e: DropdownChangeEvent, name: string) => {
    const val = e.value || null;
    setItem({ ...item, [name]: val });
  };

  const onInputChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    name: string
  ) => {
    const val = (e.target && e.target.value) || "";
    
    // Handle date fields - convert to UTC for storage
    if (name === 'received_at' && val) {
      setItem({ ...item, [name]: convertInputDateToUTC(val) });
    } else {
      setItem({ ...item, [name]: val });
    }
  };

  const onInputTextAreaChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>,
    name: string
  ) => {
    const val = (e.target && e.target.value) || " ";
    setItem({ ...item, [name]: val });
  };

  const onRichTextChange = (content: string, name: string) => {
    setItem({ ...item, [name]: content || "" });
  };

  const editItem = (item: WorkqueueItem) => {
    setItem({ ...item });
    setItemDialog(true);
  };

  const confirmDeleteItem = (item: WorkqueueItem) => {
    setItem(item);
    setDeleteItemDialog(true);
  };

  const deleteItem = async () => {
    try {
      // Call Supabase to delete the item
      const { error } = await supabase
        .from("workqueue")
        .delete()
        .eq("id", item.id);

      if (error) {
        throw error;
      }

      // Update local items by filtering out the deleted item
      const _items = items.filter((val) => val.id !== item.id);

      // Recalculate positions
      let newPosition = 0;
      let newExternalQueuePosition = 0;
      const _reorderedItems = _items.map((item) => {
        if (item.status_id === completedStatusId) {
          return { ...item, position: null }; // Keep position null for completed items
        }
        if (item.status_id === receivedStatusId) {
          newPosition++;
          newExternalQueuePosition++;
          return { ...item, position: newPosition, external_queue_position: newExternalQueuePosition };
        }
        newPosition++;
        return { ...item, position: newPosition };
      });

      // Update positions in Supabase
      const { error: reorderError } = await supabase
        .from("workqueue")
        .upsert(_reorderedItems);

      if (reorderError) {
        throw reorderError;
      }
  
      // Update local state and reset dialog/form
      setItems(_reorderedItems);
      setDeleteItemDialog(false);
      setItem(emptyItem);
    } catch (err) {
      console.error("Error deleting item or updating positions", err);
      
      // Show error message
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Failed to delete item or update positions",
        life: 3000,
      });
    }
  };

  const handleRowReorder = async (rowData: WorkqueueItem[]) => {
    let newPosition = 0;
    let newExternalQueuePosition = 0;
    const _items = rowData.map((item) => {
      if (item.status_id === completedStatusId) {
        return { ...item, position: null, external_queue_position: null };
      }
      if (item.status_id === receivedStatusId) {
        newPosition++;
        newExternalQueuePosition++;
        return { ...item, position: newPosition, external_queue_position: newExternalQueuePosition };
      }
      newPosition++;
      return { ...item, position: newPosition, external_queue_position: null  };
    });
    
    try {
      const { data, error } = await supabase
        .from("workqueue") // Replace with your actual table name
        .upsert(_items)
        .select();
  
      if (error) {
        throw error;
      }
  
      // Update items state
      setItems(_items);
    } catch (err) {
      console.error("Error recalculating positions:", err);
      // Show error toast
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Failed to recalculate positions",
        life: 3000,
      });
    }
  };
  
  const handleShowCompleted: () => void = () => {
    setShowCompleted(!showCompleted);
  };  

  const itemDialogFooter = (
    <React.Fragment>
      <Button
        label="Cancel"
        icon="pi pi-times"
        outlined
        onClick={hideItemDialog}
      />
      <Button label="Save" icon="pi pi-check" onClick={saveItem} />
    </React.Fragment>
  );
  const deleteItemDialogFooter = (
    <React.Fragment>
      <Button
        label="No"
        icon="pi pi-times"
        outlined
        onClick={hideDeleteItemDialog}
      />
      <Button
        label="Yes"
        icon="pi pi-check"
        severity="danger"
        onClick={deleteItem}
      />
    </React.Fragment>
  );

  const rowExpansionTemplate = (data: WorkqueueItem) => {
    // Status, extension (when applicable), identifier, return year and received date save in place.
    const currentStatusKey = statusKeys[data.status_id];
    const extensionEditable = currentStatusKey === 'Extended' || currentStatusKey === 'Completed';
    // Notes are always editable; Save/Cancel appear once the draft differs from what's stored.
    const notesDraft: string | undefined = editingValues[data.id]?.notes;
    const notesDirty = notesDraft !== undefined && notesDraft !== (data.notes ?? '');

    // Side tabs: flush against the card's right edge on wide screens; the active one blends into the card.
    const sideTab = (active: boolean) =>
      classNames(
        "flex cursor-pointer items-center gap-2 rounded-xl border border-app-border px-3 py-2 text-sm font-semibold tracking-wide transition-colors",
        "lg:flex-col lg:rounded-l-none lg:rounded-r-xl lg:border-l-0 lg:px-2 lg:py-3",
        active ? "relative z-10 bg-app-panel text-app-text lg:-ml-px" : "bg-app-inset text-app-text hover:bg-app-panel"
      );

    // 1 -> "1st", 2 -> "2nd", 11 -> "11th"
    const ordinal = (n: number) => {
      const v = n % 100;
      return `${n}${["th", "st", "nd", "rd"][(v - 20) % 10] || ["th", "st", "nd", "rd"][v] || "th"}`;
    };

    // Customer-facing workflow steps in order; statuses without a workflow position are left out.
    const trackerSteps = Object.keys(statusSortOrders)
      .map(Number)
      .filter((id) => statusSortOrders[id] < 1000 && statusExternalNames[id])
      .sort((a, b) => statusSortOrders[a] - statusSortOrders[b]);
    const currentStep = trackerSteps.indexOf(data.status_id);

    const clientMessageKey = `${data.identifier}-${data.return_year}`;
    const clientMessage = clientMessages[clientMessageKey];

    return (
      <div className="p-3 bg-app-inset">
        
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-0">
          {/* Left - Internal View (fields + internal notes) */}
          <div className="min-w-0 lg:flex-1">
            {/* Internal View Section */}
            <div className="bg-app-panel rounded-xl px-4 pb-4 pt-2 border border-app-border min-w-0 flex flex-col lg:h-full">
              <div className="flex items-center mb-3">
                <i className="pi pi-users text-sky-500 mr-2"></i>
                <h3 className="text-sm font-semibold text-app-text">Internal View</h3>
              </div>
              
              {/* Two columns: fields | notes (stacked on narrow screens) */}
              <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              {/* Basic Information */}
              <div className="space-y-4">
                {/* First Row: Identifier, Return Year, Received Date */}
                <div className="grid grid-cols-1 gap-4 min-w-0">
                  {/* Identifier */}
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1">
                      <label className="text-xs font-medium text-app-muted">Identifier</label>
                    </div>
                    <InputText
                      value={editingValues[data.id]?.identifier ?? data.identifier ?? ""}
                      onChange={(e) => setDraft(data.id, 'identifier', e.target.value)}
                      onBlur={() => commitField(data, 'identifier')}
                      onKeyDown={fieldKeyDown(data, 'identifier')}
                      aria-label="Identifier"
                      className="w-full min-w-0 text-sm"
                      size="small"
                    />
                  </div>

                  {/* Return Year */}
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1">
                      <label className="text-xs font-medium text-app-muted">Return Year</label>
                    </div>
                    <InputText
                      type="number"
                      value={editingValues[data.id]?.return_year ?? data.return_year ?? ""}
                      onChange={(e) => setDraft(data.id, 'return_year', e.target.value)}
                      onBlur={() => commitField(data, 'return_year')}
                      onKeyDown={fieldKeyDown(data, 'return_year')}
                      aria-label="Return year"
                      className="w-full min-w-0 text-sm"
                      size="small"
                    />
                  </div>

                  {/* Received Date */}
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1">
                      <label className="text-xs font-medium text-app-muted">Received Date</label>
                    </div>
                    <InputText
                      type="date"
                      value={editingValues[data.id]?.received_at ?? formatDateForInput(data.received_at)}
                      onChange={(e) => setDraft(data.id, 'received_at', e.target.value)}
                      onBlur={() => commitField(data, 'received_at')}
                      onKeyDown={fieldKeyDown(data, 'received_at')}
                      aria-label="Received date"
                      className="w-full min-w-0 text-sm"
                      size="small"
                    />
                  </div>
                </div>

                {/* Second Row: Status, Extension, Placeholder */}
                <div className="grid grid-cols-1 gap-4 min-w-0">
                  {/* Internal Status */}
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1">
                      <label className="text-xs font-medium text-app-muted">Status</label>
                    </div>
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Dropdown
                        value={data.status_id}
                        options={statusDropdownOptions}
                        onChange={(e) => changeStatus(data, e.value)}
                        optionLabel="name"
                        optionValue="id"
                        valueTemplate={statusValueTemplate}
                        itemTemplate={statusOptionTemplate}
                        className="w-full min-w-0"
                        aria-label="Status"
                      />
                      {statusDescriptions[data.status_id] && (
                        <span className="text-xs text-app-muted">{statusDescriptions[data.status_id]}</span>
                      )}
                    </div>
                  </div>

                  {/* Extension */}
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1">
                      <label className="text-xs font-medium text-app-muted">Extension</label>
                    </div>
                    {extensionEditable ? (
                      <Dropdown
                        value={data.extension_date_id ?? null}
                        options={extensionDropdownOptions}
                        onChange={(e) => saveFields(data, ['extension_date_id'], { values: { extension_date_id: e.value ?? null } })}
                        optionLabel="name"
                        optionValue="id"
                        placeholder="No extension date set"
                        showClear
                        aria-label="Extension date"
                        className="w-full min-w-0"
                      />
                    ) : data.extension_date_id ? (
                      <Tag value={extensions[data.extension_date_id]} severity="danger" />
                    ) : (
                      <span className="text-xs text-app-muted italic">Only for Extended or Completed returns</span>
                    )}
                  </div>
                </div>

              </div>

            <div className="min-w-0 border-t border-app-border pt-4 md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <div className="mb-1 flex items-center gap-1">
                <label className="text-xs font-medium text-app-muted">Notes</label>
              </div>
              
                <div className="h-full relative">
                  <div className="editor-container mb-2">
                    <Editor
                      value={notesDraft ?? data.notes ?? ''}
                      onTextChange={(e) => {
                        // Ignore the editor's own load/normalization; only real edits count.
                        if (e.source !== 'user') return;
                        setEditingValues(prev => ({
                          ...prev,
                          [data.id]: { ...prev[data.id], notes: e.htmlValue || '' }
                        }));
                      }}
                      style={{ height: '300px', marginBottom: '0px' }}
                      className="flex-1"
                      placeholder="Enter internal notes..."
                      headerTemplate={
                        <span className="ql-formats">
                          <button className="ql-bold" aria-label="Bold"></button>
                          <button className="ql-italic" aria-label="Italic"></button>
                          <button className="ql-underline" aria-label="Underline"></button>
                          <button className="ql-strike" aria-label="Strike"></button>
                          <button className="ql-list" value="ordered" aria-label="Ordered List"></button>
                          <button className="ql-list" value="bullet" aria-label="Bullet List"></button>
                          <button className="ql-indent" value="-1" aria-label="Outdent"></button>
                          <button className="ql-indent" value="+1" aria-label="Indent"></button>
                          <select className="ql-color" aria-label="Text Color"></select>
                          <select className="ql-background" aria-label="Background Color"></select>
                          <select className="ql-align" aria-label="Text Align"></select>
                          <button className="ql-link" aria-label="Link"></button>
                          <button className="ql-clean" aria-label="Remove Formatting"></button>
                        </span>
                      }
                    />
                    <style jsx>{`
                      .editor-container :global(.ql-toolbar) {
                        background-color: var(--app-panel) !important;
                        border-color: var(--app-border) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-stroke) {
                        stroke: var(--app-text) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-fill) {
                        fill: var(--app-text) !important;
                      }
                      .editor-container :global(.ql-toolbar button:hover) {
                        background-color: var(--app-accent-soft) !important;
                      }
                      .editor-container :global(.ql-toolbar button.ql-active) {
                        background-color: var(--app-accent-soft) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-picker-label) {
                        color: var(--app-text) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-picker-options) {
                        background-color: var(--app-panel) !important;
                        border-color: var(--app-border) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-picker-item) {
                        color: var(--app-text) !important;
                      }
                      .editor-container :global(.ql-toolbar .ql-picker-item:hover) {
                        background-color: var(--app-accent-soft) !important;
                      }
                      .editor-container :global(.ql-container) {
                        background-color: var(--app-inset) !important;
                        color: var(--app-text) ;
                        border-color: var(--app-border) !important;
                      }
                      .editor-container :global(.ql-editor) {
                        color: var(--app-text);
                      }
                      .editor-container :global(.ql-editor p) {
                        color: var(--app-text) ; 
                      }
                      .editor-container :global(.ql-editor.ql-blank::before) {
                        color: var(--app-muted);
                      opacity: 1;
                      }
                      .editor-container :global(.p-editor) {
                        margin-bottom: 0 !important;
                      }
                      .editor-container :global(.p-editor .ql-container) {
                        margin-bottom: 0 !important;
                      }
                    `}</style>
                  </div>
                  {notesDirty && (
                    <div className="flex justify-end space-x-2">
                      <button type="button" className={CANCEL_PILL} onClick={() => cancelNotes(data.id)}>
                        <i className="pi pi-times mr-2" aria-hidden="true" />
                        Cancel
                      </button>
                      <button type="button" className={PRIMARY_PILL} onClick={() => saveField(data, 'notes')}>
                        <i className="pi pi-check mr-2" aria-hidden="true" />
                        Save
                      </button>
                    </div>
                  )}
                </div>
            </div>
              </div>
            </div>
          </div>

          {/* Client View panel; shown or hidden by its side tab */}
          {clientViewOpen && (
          <div className="min-w-0 lg:ml-4 lg:w-1/3 lg:flex-none">
            <div className="bg-app-panel rounded-xl px-4 pb-4 pt-2 border border-app-border min-w-0 lg:h-full">
              <div className="flex min-h-7 items-center mb-3">
                <i className="pi pi-eye text-green-500 mr-2"></i>
                <h3 className="text-sm font-semibold text-app-text">Client View</h3>
              </div>

              <div className="space-y-4">
                  {/* Progress tracker: the workflow in statuses.sort_order, as the customer sees it */}
                  <div>
                    <label className="text-xs font-medium text-app-muted block mb-2">Progress</label>
                    <ol className="m-0 list-none p-0">
                      {trackerSteps.map((id, idx) => {
                        const state = idx < currentStep ? "done" : idx === currentStep ? "current" : "upcoming";
                        return (
                          <li key={id} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <span
                                className={classNames(
                                  "flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 text-[10px]",
                                  state === "done" && "border-app-accent bg-app-accent text-app-panel",
                                  state === "current" && "border-app-accent bg-app-panel text-app-accent",
                                  state === "upcoming" && "border-app-border bg-app-panel"
                                )}
                              >
                                {state === "done" ? <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 4.5" /></svg> : state === "current" ? <span className="h-2 w-2 rounded-full bg-app-accent" /> : null}
                              </span>
                              {idx < trackerSteps.length - 1 && (
                                <span className={classNames("w-0.5 flex-1 min-h-4", idx < currentStep ? "bg-app-accent" : "bg-app-border")} />
                              )}
                            </div>
                            <span
                              className={classNames(
                                "pb-3 text-sm leading-5",
                                state === "current" ? "font-semibold text-app-text" : state === "done" ? "text-app-text" : "text-app-muted"
                              )}
                            >
                              {statusExternalNames[id]}
                              {state === "current" && data.external_queue_position ? (
                                <span className="block text-xs font-normal text-app-muted">
                                  {ordinal(data.external_queue_position)} in the queue
                                </span>
                              ) : null}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  {/* Client Message */}
                  <div>
                    <label className="text-xs font-medium text-app-muted block mb-1">Client Message</label>
                    <div className="text-sm text-app-text bg-app-inset rounded p-3">
                      {clientMessage || "Loading message..."}
                    </div>
                  </div>
              </div>
            </div>
          </div>
          )}

          {sidePanel === "history" && (
            <div className="min-w-0 lg:ml-4 lg:w-1/3 lg:flex-none">
              <HistoryPanel
                accountId={accountId}
                workqueueId={data.id}
                refreshKey={String(data.last_updated_at ?? "")}
                statusNames={statusInternalNames}
                statusColors={statusColors}
                extensionNames={extensions}
                memberNames={memberNames}
              />
            </div>
          )}

          {/* Side tabs, attached to the right edge of the cards */}
          <div className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap lg:self-start lg:pt-5">
            <button type="button" className={sideTab(clientViewOpen)} aria-pressed={clientViewOpen} onClick={() => setSidePanel((p) => (p === "client" ? null : "client"))}>
              <i className="pi pi-eye text-green-500" aria-hidden="true" />
              <span className="lg:[writing-mode:vertical-rl]">Client View</span>
            </button>
            <button type="button" className={sideTab(sidePanel === "history")} aria-pressed={sidePanel === "history"} onClick={() => setSidePanel((p) => (p === "history" ? null : "history"))}>
              <i className="pi pi-history" aria-hidden="true" />
              <span className="lg:[writing-mode:vertical-rl]">History</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const onRowDoubleClick = (event: any) => {
    const rowData = event.data;
    if (expandedRows && expandedRows[rowData.id]) {
      // Row is expanded, collapse it
      const newExpandedRows = { ...expandedRows };
      delete newExpandedRows[rowData.id];
      setExpandedRows(newExpandedRows);
    } else {
      // Row is collapsed, expand it
      setExpandedRows({ ...expandedRows, [rowData.id]: true });
      // Fetch client message when row is expanded
      if (rowData.identifier && accountSubdomain) {
        fetchClientMessage(rowData.identifier, rowData.return_year);
      }
    }
  };

  const toggleRowExpansion = (rowData: WorkqueueItem) => {
    if (expandedRows && expandedRows[rowData.id]) {
      const newExpandedRows = { ...expandedRows };
      delete newExpandedRows[rowData.id];
      setExpandedRows(newExpandedRows);
    } else {
      setExpandedRows({ ...expandedRows, [rowData.id]: true });
      if (rowData.identifier && accountSubdomain) {
        fetchClientMessage(rowData.identifier, rowData.return_year);
      } else if (rowData.identifier && !accountSubdomain) {
        // Try to fetch subdomain again if not available
        fetchAccountSubdomain().then(() => {
          if (accountSubdomain && rowData.identifier) {
            fetchClientMessage(rowData.identifier, rowData.return_year);
          }
        });
      }
    }
  };

  // Inline field editing: a draft lives in editingValues until the field is committed (blur/Enter) or reverted (Escape).
  const skipCommit = useRef(false);

  const setDraft = (rowId: string, field: string, value: any) =>
    setEditingValues(prev => ({ ...prev, [rowId]: { ...prev[rowId], [field]: value } }));

  const clearDrafts = (rowId: string, fields: string[]) =>
    setEditingValues(prev => {
      const next = { ...(prev[rowId] ?? {}) };
      fields.forEach(f => delete next[f]);
      return { ...prev, [rowId]: next };
    });

  const commitField = (rowData: WorkqueueItem, field: string) => {
    if (skipCommit.current) {
      skipCommit.current = false;
      return;
    }
    const draft = editingValues[rowData.id]?.[field];
    if (draft === undefined) return;

    let value: any = draft;
    if (field === 'identifier') value = String(draft).trim();
    if (field === 'return_year') value = Number(draft);

    const invalid =
      (field === 'identifier' && value === '') ||
      (field === 'return_year' && !Number.isInteger(value)) ||
      (field === 'received_at' && !value);
    const current = field === 'received_at' ? formatDateForInput(rowData.received_at) : rowData[field];
    if (invalid || String(value ?? '') === String(current ?? '')) {
      clearDrafts(rowData.id, [field]); // nothing to save: show the stored value again
      return;
    }
    saveFields(rowData, [field], { values: { [field]: value } });
  };

  // Enter saves (by leaving the field); Escape puts the old value back.
  const fieldKeyDown = (rowData: WorkqueueItem, field: string) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      skipCommit.current = true;
      clearDrafts(rowData.id, [field]);
      e.currentTarget.blur();
    }
  };

  // Queue positions follow list order: completed items have none, "received" items also get an external position.
  const reposition = (list: WorkqueueItem[]): WorkqueueItem[] => {
    let newPosition = 0;
    let newExternalQueuePosition = 0;
    return list.map((item) => {
      if (item.status_id === completedStatusId) {
        return { ...item, position: null, external_queue_position: null };
      }
      if (item.status_id === receivedStatusId) {
        newPosition++;
        newExternalQueuePosition++;
        return { ...item, position: newPosition, external_queue_position: newExternalQueuePosition };
      }
      newPosition++;
      return { ...item, position: newPosition, external_queue_position: null };
    });
  };

  // Status saves immediately; any field edit in progress is left alone.
  const changeStatus = (rowData: WorkqueueItem, statusId: number) => {
    if (statusId === rowData.status_id) return;
    saveFields(rowData, ['status_id'], { values: { status_id: statusId } });
  };

  // Rows that are both selected and currently visible (filters/search can hide selected rows).
  const getSelectedVisible = () => {
    const ids = new Set(selectedItems.map((i) => i.id));
    return filteredItems.filter((i) => ids.has(i.id));
  };

  const applyBulkStatus = async () => {
    const targets = getSelectedVisible();
    if (bulkConfirm === null || targets.length === 0) return;
    setBulkSaving(true);
    try {
      const ids = targets.map((i) => i.id);
      const stamp = { last_updated_at: getCurrentUTC(), last_updated_by: userId };
      const { error } = await supabase
        .from("workqueue")
        .update({ status_id: bulkConfirm, ...stamp })
        .in("id", ids)
        .eq("account_id", accountId);
      if (error) throw error;

      const idSet = new Set(ids);
      const updated = items.map((i) => (idSet.has(i.id) ? { ...i, status_id: bulkConfirm, ...stamp } : i));
      const reordered = reposition(updated);
      const { error: reorderError } = await supabase.from("workqueue").upsert(reordered);
      if (reorderError) throw reorderError;

      setItems(reordered);
      toast.current?.show({
        severity: "success",
        summary: "Updated",
        detail: `${ids.length} ${ids.length === 1 ? "return" : "returns"} set to ${statusInternalNames[bulkConfirm]}.`,
        life: 3000,
      });
      setSelectedItems([]);
      setBulkStatus(null);
      setBulkConfirm(null);
    } catch (error) {
      console.error("Error updating statuses in bulk:", error);
      toast.current?.show({ severity: "error", summary: "Error", detail: "Failed to update the selected returns.", life: 3000 });
    } finally {
      setBulkSaving(false);
    }
  };

  // Drops an unsaved notes draft so the editor shows the stored notes again.
  const clearNotesDraft = (rowId: string) =>
    setEditingValues(prev => {
      const { notes: _drop, ...rest } = prev[rowId] ?? {};
      return { ...prev, [rowId]: rest };
    });
  const cancelNotes = clearNotesDraft;

  const saveField = (rowData: WorkqueueItem, field: string) => saveFields(rowData, [field]);

  const saveFields = async (
    rowData: WorkqueueItem,
    fields: string[],
    opts?: { values?: Record<string, any> }
  ) => {
    try {
      let updateData: any = {
        last_updated_at: getCurrentUTC(),
        last_updated_by: userId
      };
      for (const field of fields) {
        const newValue = opts?.values ? opts.values[field] : editingValues[rowData.id]?.[field];
        // Dates are converted to UTC for storage
        updateData[field] = field === 'received_at' ? convertInputDateToUTC(newValue) : newValue;
      }

      // Update in Supabase
      const { error } = await supabase
        .from("workqueue")
        .update(updateData)
        .eq("id", rowData.id);

      if (error) {
        throw error;
      }

      // Update local state
      const updatedItems = items.map(item => 
        item.id === rowData.id ? { ...item, ...updateData } : item
      );

      // If status was updated, recalculate positions for all items
      if (fields.includes('status_id')) {
        const _reorderedItems = reposition(updatedItems);

        // Update positions in Supabase
        const { error: reorderError } = await supabase
          .from("workqueue")
          .upsert(_reorderedItems);

        if (reorderError) {
          throw reorderError;
        }

        setItems(_reorderedItems);

        // Reload client message when status changes
        if (rowData.identifier && accountSubdomain) {
          fetchClientMessage(rowData.identifier, rowData.return_year);
        }
      } else {
        setItems(updatedItems);
      }

      // Saved: drop the drafts so the fields show what's stored.
      clearDrafts(rowData.id, fields);

    } catch (error: any) {
      console.error(`Error updating ${fields.join(', ')}:`, error);
      // Failed: put the fields back to what's stored (a notes draft is kept so nothing typed is lost).
      clearDrafts(rowData.id, fields.filter(f => f !== 'notes'));
      
      // Check for unique constraint violation (PostgreSQL error code 23505)
      let errorMessage = `Failed to update ${fields.join(', ')}`;
      if ((error as any)?.code === '23505' || (error as any)?.message?.includes('23505')) {
        if (fields.includes('identifier') || fields.includes('return_year')) {
          errorMessage = "That identifier is already in use for that return year.";
        }
      }
      
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: errorMessage,
        life: 3000,
      });
    }
  };

  // Filter items based on year and completed status
  // While searching, the year and "show completed" filters are bypassed so the
  // search returns every match, including items those filters would hide.
  const isSearching = globalFilterValue.trim() !== "";
  const searchTerm = globalFilterValue.trim().toLowerCase();
  const hasDirectMatch =
    isSearching &&
    items.some((i) => (i.identifier ?? "").toLowerCase().includes(searchTerm) || (i.notes ?? "").toLowerCase().includes(searchTerm));
  // Nothing matches today, so fall back to items whose identifier used to match.
  const usingHistory = isSearching && !hasDirectMatch && historyMatchIds.size > 0;
  const filteredItems = items.filter(item => {
    if (usingHistory) return historyMatchIds.has(String(item.id));
    if (isSearching) return true;

    // Year filter - if no years are selected, show all years
    const yearMatches = returnYears.length === 0 || returnYears.includes(item.return_year);
    
    // Completed status filter - if completedStatusId is null, show all items
    const completedMatches = showCompleted ? true : (completedStatusId === null || item.status_id !== completedStatusId);
    
    return yearMatches && completedMatches;
  });

  const selectedVisible = getSelectedVisible();
  const bulkBarOpen = selectedVisible.length > 0;
  // Keep the last count on screen while the bar slides away.
  const lastSelectedCount = useRef(0);
  if (bulkBarOpen) lastSelectedCount.current = selectedVisible.length;

  return (
    <div className="card flex h-full min-h-0 flex-col">
      <Toast ref={toast} position="bottom-left" />
      <WorkqueueToolbar
        showCompleted={showCompleted}
        handleShowCompleted={handleShowCompleted}
        openNew={openNew}
        globalFilterValue={globalFilterValue}
        onGlobalFilterChange={onGlobalFilterChange}
        returnYears={returnYears}
        onReturnYearsChange={setReturnYears}
        items={items}
        shownCount={filteredItems.length}
        matchedHistory={usingHistory}
      />
      {loading ? (
        <div className="app-card skeleton-table flex-1 p-4">
          <Skeleton
            shape="rectangle"
            className="mb-2"
            height="2rem"
            width="100%"
          />
          {Array(10)
            .fill(0)
            .map((_, index) => (
              <div key={index} className="flex mb-2">
                <Skeleton
                  shape="rectangle"
                  height="2rem"
                  width="10%"
                  className="mr-2"
                />
                {Array(5)
                  .fill(0)
                  .map((_, colIndex) => (
                    <Skeleton
                      key={colIndex}
                      shape="rectangle"
                      height="2rem"
                      width="15%"
                      className="mr-2"
                    />
                  ))}
              </div>
            ))}
        </div>
      ) : (
        <div ref={setTableCard} className={classNames("app-card -mx-4 min-h-0 flex-1 overflow-hidden rounded-none border-x-0 border-b-0 md:-mx-6", !bulkBarOpen && "-mb-4 md:-mb-6")}>
          <DataTable
            value={filteredItems}
            tableStyle={{ minWidth: "50rem" }}
            stripedRows
            reorderableRows
            scrollable
            scrollHeight={`${tableHeight}px`}
            onRowReorder={(e) => handleRowReorder(e.value)}
            dataKey="id"
            selectionMode="checkbox"
            selection={selectedItems}
            onSelectionChange={(e) => setSelectedItems(e.value as unknown as WorkqueueItem[])}
            filters={usingHistory ? { global: { value: null, matchMode: FilterMatchMode.CONTAINS } } : filters}
            globalFilterFields={["identifier", "notes"]}
            expandedRows={expandedRows}
            onRowToggle={(e) => setExpandedRows(e.data)}
            rowExpansionTemplate={rowExpansionTemplate}
            onRowDoubleClick={onRowDoubleClick}
          >
          <Column
            rowReorder
            key="rowReorder"
            columnKey="rowReorder"
            style={{ width: "3rem" }}
          />
          <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} exportable={false} />
          {dynamicColumns}
          <Column
            body={actionBodyTemplate}
            exportable={false}
            style={{ minWidth: "8rem" }}
            className="text-right"
          ></Column>
        </DataTable>
        </div>
      )}

      {/* Bulk actions: slides up from the bottom; the table above shrinks to make room. */}
      <div
        className={classNames(
          "grid flex-shrink-0 transition-[grid-template-rows] duration-200 ease-out",
          bulkBarOpen ? "grid-rows-[1fr] -mx-4 -mb-4 md:-mx-6 md:-mb-6" : "grid-rows-[0fr]"
        )}
        aria-hidden={!bulkBarOpen}
      >
        <div className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-t border-app-border bg-app-panel px-4 py-3 md:px-6">
            <span className="text-sm font-medium text-app-text">
              {lastSelectedCount.current.toLocaleString()} selected
            </span>
            <Dropdown
              value={bulkStatus}
              options={statusDropdownOptions}
              optionLabel="name"
              optionValue="id"
              placeholder="Set status…"
              valueTemplate={statusValueTemplate}
              itemTemplate={statusOptionTemplate}
              onChange={(e) => setBulkConfirm(e.value)}
              appendTo={typeof document !== "undefined" ? document.body : undefined}
              disabled={!bulkBarOpen}
              className="w-56"
            />
            <Button label="Clear selection" text size="small" onClick={() => setSelectedItems([])} disabled={!bulkBarOpen} />
          </div>
        </div>
      </div>

      <Dialog
        visible={itemDialog}
        style={{ width: "60rem" }}
        breakpoints={{ "960px": "75vw", "641px": "90vw" }}
        header="Add New Return"
        modal
        className="p-fluid"
        footer={itemDialogFooter}
        onHide={hideItemDialog}
      >
        <div className="p-3 bg-app-inset">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Left Side - Basic Information */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-app-panel rounded-xl p-4 border border-app-border">
                <div className="flex items-center mb-3">
                  <i className="pi pi-file-plus text-sky-500 mr-2"></i>
                  <h3 className="text-sm font-semibold text-app-text">Basic Information</h3>
                </div>
                
                {/* First Row: Identifier, Return Year, Received Date */}
                <div className="grid grid-cols-3 gap-2 min-w-0 mb-4">
                  <div className="min-w-0">
                    <label htmlFor="identifier" className="text-xs font-medium text-app-muted block mb-1">
                      Identifier *
                    </label>
                    <InputText
                      id="identifier"
                      value={item.identifier}
                      onChange={(e) => onInputChange(e, "identifier")}
                      required
                      autoFocus
                      className={classNames("text-sm", { "p-invalid": submitted && !item.identifier })}
                    />
                    {submitted && !item.identifier && (
                      <small className="text-red-500 text-xs">Identifier is required</small>
                    )}
                    {submitted && !isIdentifierAvailable && (
                      <small className="text-red-500 text-xs">Identifier is already taken</small>
                    )}
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="return_year" className="text-xs font-medium text-app-muted block mb-1">
                      Return Year
                    </label>
                    <InputText
                      id="return_year"
                      type="number"
                      value={item.return_year?.toString() || ""}
                      onChange={(e) => onInputChange(e, "return_year")}
                      className="text-sm"
                    />
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="received_at" className="text-xs font-medium text-app-muted block mb-1">
                      Received Date
                    </label>
                    <InputText
                      id="received_at"
                      type="date"
                      value={item.received_at ? formatDateForInput(item.received_at) : ''}
                      onChange={(e) => onInputChange(e, "received_at")}
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Second Row: Status, Extension, Placeholder */}
                <div className="grid grid-cols-3 gap-2 min-w-0">
                  <div className="min-w-0">
                    <label htmlFor="status_id" className="text-xs font-medium text-app-muted block mb-1">
                      Status
                    </label>
                    <Dropdown
                      id="status_id"
                      value={item.status_id}
                      options={statusDropdownOptions}
                      onChange={(e) => onDropdownChange(e, "status_id")}
                      itemTemplate={(option: { id: number; name: string }) => (
                        <Tag value={option.name} severity={statusColors[option.id]} />
                      )}
                      optionLabel="name"
                      optionValue="id"
                      className="text-sm"
                    />
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="extension_date_id" className="text-xs font-medium text-app-muted block mb-1">
                      Extension Date
                    </label>
                    <Dropdown
                      id="extension_date_id"
                      value={item.extension_date_id ?? ""}
                      options={extensionDropdownOptions}
                      onChange={(e) => onDropdownChange(e, "extension_date_id")}
                      placeholder="No extension date set"
                      showClear
                      disabled={item.status_id !== extendedStatusId}
                      itemTemplate={(option: { id: number; name: string }) => (
                        <Tag value={option.name} severity={option.id ? "danger" : null} />
                      )}
                      optionLabel="name"
                      optionValue="id"
                      className={classNames("text-sm", { "p-invalid": submitted && item.status_id === extendedStatusId && !item.extension_date_id })}
                    />
                    {submitted && item.status_id === extendedStatusId && !item.extension_date_id && (
                      <small className="text-red-500 text-xs">Extension date is required for Extended status</small>
                    )}
                  </div>

                  {/* Placeholder */}
                  <div></div>
                </div>
              </div>
            </div>

            {/* Right Side - Notes */}
            <div className="lg:col-span-1">
              <div className="bg-app-panel rounded-xl p-4 border border-app-border h-full">
                <div className="flex items-center mb-3">
                  <i className="pi pi-file-edit text-amber-500 mr-2"></i>
                  <label className="text-sm font-semibold text-app-text">Internal Notes</label>
                </div>
                
                <div className="editor-container">
                  <Editor
                    value={item.notes}
                    onTextChange={(e) => onRichTextChange(e.htmlValue || '', 'notes')}
                    style={{ height: '200px' }}
                    className="flex-1"
                    placeholder="Enter any additional notes..."
                    headerTemplate={
                      <span className="ql-formats">
                        <button className="ql-bold" aria-label="Bold"></button>
                        <button className="ql-italic" aria-label="Italic"></button>
                        <button className="ql-underline" aria-label="Underline"></button>
                        <button className="ql-strike" aria-label="Strike"></button>
                        <button className="ql-list" value="ordered" aria-label="Ordered List"></button>
                        <button className="ql-list" value="bullet" aria-label="Bullet List"></button>
                        <button className="ql-indent" value="-1" aria-label="Outdent"></button>
                        <button className="ql-indent" value="+1" aria-label="Indent"></button>
                        <select className="ql-color" aria-label="Text Color"></select>
                        <select className="ql-background" aria-label="Background Color"></select>
                        <select className="ql-align" aria-label="Text Align"></select>
                        <button className="ql-link" aria-label="Link"></button>
                        <button className="ql-clean" aria-label="Remove Formatting"></button>
                      </span>
                    }
                  />
                  <style jsx>{`
                    .editor-container :global(.ql-toolbar) {
                      background-color: var(--app-panel) !important;
                      border-color: var(--app-border) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-stroke) {
                      stroke: var(--app-text) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-fill) {
                      fill: var(--app-text) !important;
                    }
                    .editor-container :global(.ql-toolbar button:hover) {
                      background-color: var(--app-accent-soft) !important;
                    }
                    .editor-container :global(.ql-toolbar button.ql-active) {
                      background-color: var(--app-accent-soft) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-picker-label) {
                      color: var(--app-text) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-picker-options) {
                      background-color: var(--app-panel) !important;
                      border-color: var(--app-border) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-picker-item) {
                      color: var(--app-text) !important;
                    }
                    .editor-container :global(.ql-toolbar .ql-picker-item:hover) {
                      background-color: var(--app-accent-soft) !important;
                    }
                    .editor-container :global(.ql-container) {
                      background-color: var(--app-inset) !important;
                      color: var(--app-text);
                      border-color: var(--app-border) !important;
                    }
                    .editor-container :global(.ql-editor) {
                      color: var(--app-text);
                    }
                    .editor-container :global(.ql-editor p) {
                      color: var(--app-text); 
                    }
                    .editor-container :global(.ql-editor.ql-blank::before) {
                      color: var(--app-muted);
                      opacity: 1;
                    }
                  `}</style>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={bulkConfirm !== null}
        style={{ width: "30rem" }}
        breakpoints={{ "960px": "75vw", "641px": "90vw" }}
        header="Change status"
        modal
        onHide={() => setBulkConfirm(null)}
        footer={
          <React.Fragment>
            <button type="button" className={CANCEL_PILL} onClick={() => setBulkConfirm(null)} disabled={bulkSaving}>
              <i className="pi pi-times mr-2" aria-hidden="true" />
              Cancel
            </button>
            <button type="button" className={PRIMARY_PILL} onClick={applyBulkStatus} disabled={bulkSaving}>
              {bulkSaving ? <i className="pi pi-spin pi-spinner mr-2" aria-hidden="true" /> : <i className="pi pi-check mr-2" aria-hidden="true" />}
              Apply
            </button>
          </React.Fragment>
        }
      >
        {bulkConfirm !== null && (
          <p className="m-0 text-sm text-app-text">
            Set <b>{selectedVisible.length.toLocaleString()}</b> {selectedVisible.length === 1 ? "return" : "returns"} to{" "}
            <Tag value={statusInternalNames[bulkConfirm]} severity={statusColors[bulkConfirm]} />?
          </p>
        )}
      </Dialog>

      <Dialog
        visible={deleteItemDialog}
        style={{ width: "32rem" }}
        breakpoints={{ "960px": "75vw", "641px": "90vw" }}
        header="Confirm"
        modal
        footer={deleteItemDialogFooter}
        onHide={hideDeleteItemDialog}
      >
        <div className="confirmation-content">
          <i
            className="pi pi-exclamation-triangle mr-3"
            style={{ fontSize: "2rem" }}
          />
          {item && (
            <span>
              Are you sure you want to delete <b>{item.identifier}</b>?
            </span>
          )}
        </div>
      </Dialog>
    </div>
  );
}
