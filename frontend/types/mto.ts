export type Category = "PIPE" | "FITTING" | "FLANGE" | "VALVE" | "GASKET" | "BOLT" | "SUPPORT";
export type Unit = "M" | "EA" | "SET";
export type EndType = "BW" | "SW" | "THD" | "FLGD";

export interface DrawingMeta {
  drawing_no: string;
  revision: string;
  line_number: string;
  nps: string;
  material_class: string;
  service: string;
  date?: string | null;
  engineer?: string | null;
  unit?: string | null;
}

export interface MTOItem {
  item_no: number;
  category: Category;
  description: string;
  size_nps: string;
  schedule_rating: string;
  material_spec: string;
  end_type: EndType;
  quantity: number;
  unit: Unit;
  length_m?: number | null;
  confidence?: number | null;
  remarks: string;
}

export interface MTOSummary {
  total_pipe_length_m: number;
  fittings: number;
  flanges: number;
  valves: number;
  gaskets: number;
  bolt_sets: number;
  field_welds: number;
  supports: number;
}

export interface MTOResponse {
  job_id: string;
  status: string;
  is_mock: boolean;
  drawing_meta: DrawingMeta;
  items: MTOItem[];
  summary: MTOSummary;
}
