from collections import defaultdict
import csv
from datetime import datetime, timezone
import io
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import require_roles
from app.models.ai_classification import AIClassification
from app.models.complaint import Complaint, ComplaintPriority, ComplaintStatus
from app.models.operations import Assignment, AssignmentStatus
from app.models.user import User, UserRole

router = APIRouter(prefix="/admin", tags=["Analytics & Reports"])


def _dt_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _filter_complaints(
    db: Session,
    *,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    ward: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[ComplaintStatus] = None,
    priority: Optional[ComplaintPriority] = None,
    staff_id: Optional[str] = None,
) -> list[Complaint]:
    conditions = []
    if date_from:
        conditions.append(Complaint.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        conditions.append(Complaint.created_at <= datetime.fromisoformat(f"{date_to}T23:59:59"))
    if ward:
        conditions.append(Complaint.ward.ilike(f"%{ward.strip()}%"))
    if category:
        conditions.append(Complaint.category == category)
    if status_filter is not None:
        conditions.append(Complaint.status == status_filter)
    if priority is not None:
        conditions.append(Complaint.priority == priority)
    if staff_id:
        conditions.append(Complaint.assigned_staff_id == staff_id)

    return db.scalars(
        select(Complaint).where(*conditions).order_by(Complaint.created_at.desc())
    ).all()


@router.get("/analytics")
def get_admin_analytics(
    trend_range: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    priority: Optional[ComplaintPriority] = Query(default=None),
    staff_id: Optional[str] = Query(default=None),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    now = datetime.now(timezone.utc)
    complaints = _filter_complaints(
        db,
        date_from=date_from,
        date_to=date_to,
        ward=ward,
        category=category,
        status_filter=status_filter,
        priority=priority,
        staff_id=staff_id,
    )
    assignments = db.scalars(select(Assignment)).all()
    staff_users = {
        u.id: u.full_name
        for u in db.scalars(select(User).where(User.role == UserRole.staff)).all()
    }
    ai_scans = db.scalars(select(AIClassification)).all()

    complaint_ids = {c.id for c in complaints}
    overdue_ids = {
        a.complaint_id
        for a in assignments
        if a.complaint_id in complaint_ids
        and a.deadline
        and _dt_utc(a.deadline) < now
        and a.status not in (AssignmentStatus.completed, AssignmentStatus.reassigned)
    }

    total = len(complaints)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    this_month = sum(
        1 for c in complaints if _dt_utc(c.created_at) and _dt_utc(c.created_at) >= month_start
    )
    resolved = sum(1 for c in complaints if c.status == ComplaintStatus.resolved)
    pending = sum(
        1
        for c in complaints
        if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review)
    )
    in_progress = sum(
        1
        for c in complaints
        if c.status
        in (
            ComplaintStatus.assigned,
            ComplaintStatus.accepted,
            ComplaintStatus.in_progress,
            ComplaintStatus.resolution_submitted,
        )
    )
    reopened = sum(1 for c in complaints if c.status == ComplaintStatus.reopened)
    unassigned = sum(
        1
        for c in complaints
        if c.assigned_staff_id is None
        and c.status not in (ComplaintStatus.resolved, ComplaintStatus.rejected)
    )
    resolution_rate = round((resolved / total) * 100.0, 1) if total > 0 else 0.0

    resolved_hours = [
        (_dt_utc(c.updated_at) - _dt_utc(c.created_at)).total_seconds() / 3600.0
        for c in complaints
        if c.status == ComplaintStatus.resolved and c.updated_at and c.created_at
    ]
    avg_res_hours = (
        round(sum(resolved_hours) / len(resolved_hours), 1) if resolved_hours else 0.0
    )

    # 1. Trend + 5. Resolution time trend
    trend_map: dict[str, int] = defaultdict(int)
    res_time_map: dict[str, list[float]] = defaultdict(list)
    for c in complaints:
        dt = _dt_utc(c.created_at)
        if not dt:
            continue
        if trend_range == "daily":
            key = dt.strftime("%Y-%m-%d")
        elif trend_range == "weekly":
            iso = dt.isocalendar()
            key = f"{iso.year}-W{iso.week:02d}"
        else:
            key = dt.strftime("%Y-%m")
        trend_map[key] += 1
        if c.status == ComplaintStatus.resolved and c.updated_at:
            hrs = (_dt_utc(c.updated_at) - dt).total_seconds() / 3600.0
            res_time_map[key].append(hrs)

    trends = [{"period": k, "count": v} for k, v in sorted(trend_map.items())]
    resolution_time_trends = [
        {
            "period": k,
            "avg_hours": round(sum(v) / len(v), 1) if v else 0.0,
        }
        for k, v in sorted(res_time_map.items())
    ]

    # 2. Status distribution
    status_map: dict[str, int] = defaultdict(int)
    for c in complaints:
        status_map[c.status.value] += 1
    status_distribution = [{"status": k, "count": v} for k, v in status_map.items()]

    # 3. Category distribution
    cat_map: dict[str, int] = defaultdict(int)
    for c in complaints:
        cat_map[c.category] += 1
    category_distribution = [
        {"category": k, "count": v}
        for k, v in sorted(cat_map.items(), key=lambda x: -x[1])
    ]

    # 4. Ward comparison
    ward_map: dict[str, dict] = {}
    for c in complaints:
        w = c.ward or "Unassigned"
        if w not in ward_map:
            ward_map[w] = {"ward": w, "total": 0, "resolved": 0, "pending": 0}
        ward_map[w]["total"] += 1
        if c.status == ComplaintStatus.resolved:
            ward_map[w]["resolved"] += 1
        elif c.status in (ComplaintStatus.pending, ComplaintStatus.under_review):
            ward_map[w]["pending"] += 1
    ward_comparison = sorted(ward_map.values(), key=lambda x: -x["total"])

    # 6. Staff performance
    staff_perf_map: dict[str, dict] = {
        uid: {"staff_id": uid, "name": name, "assigned": 0, "resolved": 0}
        for uid, name in staff_users.items()
    }
    for c in complaints:
        if c.assigned_staff_id and c.assigned_staff_id in staff_perf_map:
            staff_perf_map[c.assigned_staff_id]["assigned"] += 1
            if c.status == ComplaintStatus.resolved:
                staff_perf_map[c.assigned_staff_id]["resolved"] += 1
    staff_performance = list(staff_perf_map.values())

    # 7. Priority distribution
    prio_map: dict[str, int] = defaultdict(int)
    for c in complaints:
        prio_map[c.priority.value] += 1
    priority_distribution = [{"priority": k, "count": v} for k, v in prio_map.items()]

    # 8. Reporting source / AI scan usage
    ai_assisted_count = sum(1 for c in complaints if c.ai_predicted_category is not None)
    reporting_sources = [
        {"source": "Standard Web Report", "count": total - ai_assisted_count},
        {"source": "AI Scanner Assisted", "count": ai_assisted_count},
        {"source": "Standalone AI Scans", "count": len(ai_scans)},
    ]

    # Rule-based insights from actual data
    insights: list[str] = []
    if ward_comparison:
        top_ward = ward_comparison[0]
        insights.append(
            f"Highest complaint volume: {top_ward['ward']} with {top_ward['total']} complaint(s)."
        )
        repeated = [w["ward"] for w in ward_comparison if w["total"] >= 3]
        if repeated:
            insights.append(
                f"Repeated complaint hotspots (3+ reports): {', '.join(repeated)}."
            )
    if category_distribution:
        top_cat = category_distribution[0]
        insights.append(
            f"Most frequently reported category: {top_cat['category']} ({top_cat['count']} report(s))."
        )
    if resolved_hours:
        insights.append(f"Average resolution turnaround time is {avg_res_hours} hours.")
    if overdue_ids:
        insights.append(
            f"{len(overdue_ids)} complaint(s) are currently overdue past their assignment deadline."
        )
    if staff_performance:
        loads = [s["assigned"] for s in staff_performance]
        if max(loads) - min(loads) >= 3:
            insights.append(
                "Staff workload imbalance detected (difference of 3+ assigned tasks across staff)."
            )

    return {
        "kpis": {
            "total_complaints": total,
            "this_month_complaints": this_month,
            "resolved_complaints": resolved,
            "pending_complaints": pending,
            "in_progress_complaints": in_progress,
            "overdue_complaints": len(overdue_ids),
            "resolution_rate": resolution_rate,
            "avg_resolution_hours": avg_res_hours,
            "reopened_complaints": reopened,
            "unassigned_complaints": unassigned,
        },
        "charts": {
            "trends": trends,
            "status_distribution": status_distribution,
            "category_distribution": category_distribution,
            "ward_comparison": ward_comparison,
            "resolution_time_trends": resolution_time_trends,
            "staff_performance": staff_performance,
            "priority_distribution": priority_distribution,
            "reporting_sources": reporting_sources,
        },
        "insights": insights,
        "staff_options": [
            {"id": uid, "name": name} for uid, name in staff_users.items()
        ],
    }


def _build_report_payload(
    db: Session,
    *,
    report_type: str,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    ward: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[ComplaintStatus] = None,
    priority: Optional[ComplaintPriority] = None,
) -> dict:
    now = datetime.now(timezone.utc)
    complaints = _filter_complaints(
        db,
        date_from=date_from,
        date_to=date_to,
        ward=ward,
        category=category,
        status_filter=status_filter,
        priority=priority,
    )
    staff_users = {
        u.id: u.full_name
        for u in db.scalars(select(User).where(User.role == UserRole.staff)).all()
    }

    columns: list[str] = []
    rows: list[list[str]] = []

    if report_type == "ward":
        columns = ["Ward", "Total", "Pending", "In Progress", "Resolved", "Resolution Rate"]
        grouped: dict[str, list[Complaint]] = defaultdict(list)
        for c in complaints:
            grouped[c.ward].append(c)
        for w_name, items in sorted(grouped.items()):
            tot = len(items)
            pend = sum(1 for c in items if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review))
            res = sum(1 for c in items if c.status == ComplaintStatus.resolved)
            in_p = tot - pend - res
            rate = f"{round((res / tot) * 100, 1) if tot else 0.0}%"
            rows.append([w_name, str(tot), str(pend), str(in_p), str(res), rate])

    elif report_type == "staff":
        columns = ["Staff Name", "Assigned Complaints", "Resolved", "Active", "Resolution Rate"]
        grouped_staff: dict[str, list[Complaint]] = defaultdict(list)
        for c in complaints:
            if c.assigned_staff_id:
                grouped_staff[c.assigned_staff_id].append(c)
        for uid, name in staff_users.items():
            items = grouped_staff.get(uid, [])
            tot = len(items)
            res = sum(1 for c in items if c.status == ComplaintStatus.resolved)
            act = tot - res
            rate = f"{round((res / tot) * 100, 1) if tot else 0.0}%"
            rows.append([name, str(tot), str(res), str(act), rate])

    elif report_type == "category":
        columns = ["Category", "Count", "Resolved", "Pending"]
        grouped_cat: dict[str, list[Complaint]] = defaultdict(list)
        for c in complaints:
            grouped_cat[c.category].append(c)
        for cat_name, items in sorted(grouped_cat.items()):
            res = sum(1 for c in items if c.status == ComplaintStatus.resolved)
            pend = sum(1 for c in items if c.status in (ComplaintStatus.pending, ComplaintStatus.under_review))
            rows.append([cat_name, str(len(items)), str(res), str(pend)])

    elif report_type == "status":
        columns = ["Status", "Count"]
        counts: dict[str, int] = defaultdict(int)
        for c in complaints:
            counts[c.status.value] += 1
        for st, cnt in counts.items():
            rows.append([st, str(cnt)])

    elif report_type == "overdue":
        columns = ["Complaint ID", "Title", "Ward", "Assigned Staff", "Deadline", "Status"]
        assignments = db.scalars(select(Assignment)).all()
        comp_map = {c.id: c for c in complaints}
        for a in assignments:
            if (
                a.complaint_id in comp_map
                and a.deadline
                and _dt_utc(a.deadline) < now
                and a.status not in (AssignmentStatus.completed, AssignmentStatus.reassigned)
            ):
                c = comp_map[a.complaint_id]
                rows.append([
                    c.complaint_number,
                    c.title,
                    c.ward,
                    staff_users.get(a.staff_id, "Unknown"),
                    a.deadline.strftime("%Y-%m-%d %H:%M"),
                    c.status.value,
                ])

    elif report_type == "ai_classification":
        columns = ["Scan ID", "Predicted Category", "Confidence", "Model Version", "User Correction", "Date"]
        scans = db.scalars(select(AIClassification).order_by(AIClassification.created_at.desc())).all()
        for s in scans:
            rows.append([
                s.id[:8],
                s.predicted_category,
                f"{round(s.confidence * 100, 1)}%",
                s.model_version,
                s.user_correction or "None",
                s.created_at.strftime("%Y-%m-%d %H:%M"),
            ])

    else:  # monthly / general complaint listing
        columns = ["Complaint ID", "Title", "Category", "Ward", "Priority", "Status", "Assigned Staff", "Created"]
        for c in complaints:
            rows.append([
                c.complaint_number,
                c.title,
                c.category,
                c.ward,
                c.priority.value,
                c.status.value,
                staff_users.get(c.assigned_staff_id, "Unassigned") if c.assigned_staff_id else "Unassigned",
                c.created_at.strftime("%Y-%m-%d"),
            ])

    return {
        "report_type": report_type,
        "generated_at": now.isoformat(),
        "filters": {
            "date_from": date_from,
            "date_to": date_to,
            "ward": ward,
            "category": category,
            "status": status_filter.value if status_filter else None,
            "priority": priority.value if priority else None,
        },
        "summary": {
            "total_records": len(rows),
            "matching_complaints": len(complaints),
        },
        "columns": columns,
        "rows": rows,
    }


@router.get("/reports")
def generate_report(
    report_type: str = Query(
        default="monthly",
        pattern="^(monthly|ward|status|staff|category|overdue|ai_classification)$",
    ),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    priority: Optional[ComplaintPriority] = Query(default=None),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    return _build_report_payload(
        db,
        report_type=report_type,
        date_from=date_from,
        date_to=date_to,
        ward=ward,
        category=category,
        status_filter=status_filter,
        priority=priority,
    )


@router.get("/reports/export")
def export_report_csv(
    report_type: str = Query(
        default="monthly",
        pattern="^(monthly|ward|status|staff|category|overdue|ai_classification)$",
    ),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    priority: Optional[ComplaintPriority] = Query(default=None),
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
):
    payload = _build_report_payload(
        db,
        report_type=report_type,
        date_from=date_from,
        date_to=date_to,
        ward=ward,
        category=category,
        status_filter=status_filter,
        priority=priority,
    )
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(payload["columns"])
    writer.writerows(payload["rows"])
    buf.seek(0)
    filename = f"ecosort-{report_type}-report-{datetime.now(timezone.utc).strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
