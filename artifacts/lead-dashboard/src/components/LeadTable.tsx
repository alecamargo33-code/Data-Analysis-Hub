import { useState, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(dateStr: string | null | undefined, fmt = "dd/MM/yyyy"): string {
  if (!dateStr) return "-";
  try {
    return format(parseLocalDate(dateStr), fmt, { locale: ptBR });
  } catch (e) {
    return dateStr;
  }
}

const TEMP_COLORS: Record<string, string> = {
  "Muito Quente": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  "Quente": "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  "Morna": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  "Fria": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "Gelada": "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
};

export function LeadTable({ data }: { data: any[] }) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "empresa",
        header: "Empresa",
        cell: ({ row }) => <span className="font-medium text-sm">{row.original.empresa}</span>,
      },
      {
        accessorKey: "contato",
        header: "Contato",
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.contato || "-"}</span>,
      },
      {
        accessorKey: "email",
        header: "E-mail",
        cell: ({ row }) => <span className="text-sm">{row.original.email || "-"}</span>,
      },
      {
        accessorKey: "telefone",
        header: "Telefone",
        cell: ({ row }) => <span className="text-sm">{row.original.telefone || "-"}</span>,
      },
      {
        accessorKey: "quantVidas",
        header: "Vidas",
        cell: ({ row }) => <span className="text-sm">{row.original.quantVidas || "-"}</span>,
      },
      {
        accessorKey: "temperatura",
        header: "Temperatura",
        cell: ({ row }) => {
          const temp = row.original.temperatura;
          if (!temp) return "-";
          const colorClass = TEMP_COLORS[temp] || "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
          return <Badge variant="outline" className={`font-medium border-0 ${colorClass}`}>{temp}</Badge>;
        },
      },
      {
        accessorKey: "retornou",
        header: "Retornou",
        cell: ({ row }) => {
          const val = row.original.retornou;
          return val === "Sim" ? (
            <Badge variant="outline" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 border-0">Sim</Badge>
          ) : (
            <Badge variant="outline" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-0">Não</Badge>
          );
        },
      },
      {
        accessorKey: "proposta",
        header: "Proposta",
        cell: ({ row }) => {
          const val = row.original.proposta;
          return val === "Sim" ? (
            <Badge variant="outline" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 border-0">Sim</Badge>
          ) : (
            <Badge variant="outline" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-0">Não</Badge>
          );
        },
      },
      {
        accessorKey: "contatoInicial",
        header: "Data do Contato",
        cell: ({ row }) => <span className="text-sm">{formatDate(row.original.contatoInicial)}</span>,
      },
    ],
    []
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Input
          placeholder="Buscar por empresa, contato..."
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          className="max-w-sm"
        />
        <Button 
          variant="outline" 
          onClick={() => {
            const rows = table.getFilteredRowModel().rows;
            const headers = table.getAllColumns().map((col) => col.id);
            const csvContent = [
              headers.join(","),
              ...rows.map((row) => headers.map((header) => {
                const value = row.getValue(header);
                return typeof value === "string" ? `"${value}"` : value;
              }).join(","))
            ].join("\n");
            const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "leads.csv";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Exportar Tabela (CSV)
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} onClick={header.column.getToggleSortingHandler()} className="cursor-pointer select-none">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {{ asc: " 🔼", desc: " 🔽" }[header.column.getIsSorted() as string] ?? null}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  Nenhum lead encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Mostrando {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1} até{" "}
          {Math.min((table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize, table.getFilteredRowModel().rows.length)}{" "}
          de {table.getFilteredRowModel().rows.length} resultados
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>Anterior</Button>
          <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>Próxima</Button>
        </div>
      </div>
    </div>
  );
}
