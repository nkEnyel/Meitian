import { getDb } from "./connection";
import { events } from "@db/schema";

export interface EventInsert {
  installId: string;
  userId: number | null;
  name: string;
  props: unknown;
  pairKey: string | null;
  clientTs: Date;
}

/** Inserta un lote de eventos de analítica (ya validados por la ruta). */
export async function insertEvents(rows: EventInsert[]): Promise<void> {
  if (rows.length === 0) return;
  await getDb()
    .insert(events)
    .values(rows.map((r) => ({ ...r, props: r.props ?? null })));
}
