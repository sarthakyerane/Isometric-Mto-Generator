from __future__ import annotations
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, model_validator


class Category(str, Enum):
    PIPE = "PIPE"
    FITTING = "FITTING"
    FLANGE = "FLANGE"
    VALVE = "VALVE"
    GASKET = "GASKET"
    BOLT = "BOLT"
    SUPPORT = "SUPPORT"


class Unit(str, Enum):
    M = "M"        # metres — pipes only
    EA = "EA"      # each — discrete items
    SET = "SET"    # bolt sets / gaskets per flanged joint


class EndType(str, Enum):
    BW = "BW"      # butt-weld
    SW = "SW"      # socket-weld
    THD = "THD"    # threaded
    FLGD = "FLGD"  # flanged


class DrawingMeta(BaseModel):
    drawing_no: str = Field(default="UNKNOWN", description="Drawing / document number")
    revision: str = Field(default="0", description="Revision letter or number")
    line_number: str = Field(default="UNKNOWN", description="Pipeline tag e.g. 6\"-P-1501-A1A-IH")
    nps: str = Field(default="UNKNOWN", description="Nominal Pipe Size in inches")
    material_class: str = Field(default="UNKNOWN", description="Piping material class from line number")
    service: str = Field(default="UNKNOWN", description="Service / fluid code")
    date: Optional[str] = None
    engineer: Optional[str] = None
    unit: Optional[str] = None


class MTOItem(BaseModel):
    item_no: int = Field(description="Sequential item number")
    category: Category
    description: str = Field(description="Full engineering description with standard reference")
    size_nps: str = Field(description="NPS in inches; reducing items: '6\"x4\"'")
    schedule_rating: str = Field(
        default="STD",
        description="Pipe schedule (SCH 40) or pressure class (CL150)"
    )
    material_spec: str = Field(description="ASTM/ASME material grade")
    end_type: EndType = Field(default=EndType.BW)
    quantity: float = Field(ge=0)
    unit: Unit
    length_m: Optional[float] = Field(
        default=None,
        description="Total cut length in metres — PIPE items only"
    )
    confidence: Optional[float] = Field(
        default=None,
        ge=0.0,
        le=1.0,
        description="Extraction confidence 0-1"
    )
    remarks: str = Field(default="")

    @model_validator(mode="after")
    def pipe_must_have_length(self) -> MTOItem:
        if self.category == Category.PIPE and self.length_m is None:
            self.length_m = 0.0
        if self.category != Category.PIPE:
            self.unit = Unit.EA if self.category not in (Category.BOLT,) else Unit.SET
        return self


class MTOSummary(BaseModel):
    total_pipe_length_m: float = Field(default=0.0)
    fittings: int = Field(default=0)
    flanges: int = Field(default=0)
    valves: int = Field(default=0)
    gaskets: int = Field(default=0)
    bolt_sets: int = Field(default=0)
    field_welds: int = Field(default=0)
    supports: int = Field(default=0)


class MTOResponse(BaseModel):
    job_id: str
    status: str = Field(default="completed")
    is_mock: bool = Field(
        default=False,
        description="True when no API key configured — clearly labelled sample output"
    )
    drawing_meta: DrawingMeta
    items: list[MTOItem]
    summary: MTOSummary

    @model_validator(mode="after")
    def compute_summary(self) -> MTOResponse:
        """Derive summary totals from items list — always consistent."""
        pipe_length = sum(
            (i.length_m or 0.0) for i in self.items if i.category == Category.PIPE
        )
        fittings = sum(int(i.quantity) for i in self.items if i.category == Category.FITTING)
        flanges = sum(int(i.quantity) for i in self.items if i.category == Category.FLANGE)
        valves = sum(int(i.quantity) for i in self.items if i.category == Category.VALVE)
        gaskets = sum(int(i.quantity) for i in self.items if i.category == Category.GASKET)
        bolts = sum(int(i.quantity) for i in self.items if i.category == Category.BOLT)
        supports = sum(int(i.quantity) for i in self.items if i.category == Category.SUPPORT)

        # Derive gaskets and bolt sets from flanges if not explicitly listed
        if gaskets == 0 and flanges > 0:
            flanged_joints = flanges // 2
            gaskets = flanged_joints
            bolts = flanged_joints

        self.summary = MTOSummary(
            total_pipe_length_m=round(pipe_length, 3),
            fittings=fittings,
            flanges=flanges,
            valves=valves,
            gaskets=gaskets,
            bolt_sets=bolts,
            field_welds=self.summary.field_welds if self.summary else 0,
            supports=supports,
        )
        return self


class ExtractionError(BaseModel):
    error: str
    detail: str
