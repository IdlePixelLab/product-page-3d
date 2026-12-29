"""Estimate sequential offline render time from representative per-shot timings."""
import argparse
import csv
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

def number(s):
    try:
        value = Decimal(s.strip())
    except (InvalidOperation, AttributeError):
        raise ValueError("请填写有效数字") from None
    if not value.is_finite() or value <= 0:
        raise ValueError("所有耗时、时长和帧率均需为正数")
    return value

def estimate(path):
    result = []
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.DictReader(stream)
        if rows.fieldnames != ["画幅", "镜头", "秒数", "帧率", "每帧实测秒数"]:
            raise ValueError("请沿用示例 CSV 中的五列表头")
        for row in rows:
            try:
                if None in row or None in row.values():
                    raise ValueError("列数错误")
                name, shot = row["画幅"].strip(), row["镜头"].strip()
                if not name or not shot:
                    raise ValueError("请填写画幅和镜头")
                frames = int((number(row["秒数"])*number(row["帧率"])).to_integral_value(rounding=ROUND_HALF_UP))
                if frames < 1:
                    raise ValueError("镜头不足一帧")
                samples = [number(v) for v in row["每帧实测秒数"].split()]
                if not samples:
                    raise ValueError("请提供实测样帧耗时")
                cost = frames*sum(samples)/len(samples)
                result.append((name,shot,frames,len(samples),cost))
            except ValueError as e:
                raise ValueError(f"第 {rows.line_num} 行，{e}") from None
    if not result:
        raise ValueError("没有镜头数据")
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    args = parser.parse_args()
    try:
        rows = estimate(args.csv)
    except (OSError,ValueError,csv.Error) as e:
        parser.error(str(e))
    total = sum(x[4] for x in rows)
    print("按预计耗时降序排列，少于三张样帧的镜头建议补测。")
    for name,shot,frames,n,sec in sorted(rows,key=lambda r:r[4],reverse=True):
        print(f"{name}｜{shot}  {frames} 帧，样帧 {n} 张，约 {sec/60:.2f} 分钟，占 {100*sec/total:.1f}%")
    print(f"共 {sum(x[2] for x in rows)} 帧，串行渲染约 {total/60:.2f} 分钟。")
    print("仅按样帧均值估算，未计入建模、编码、返工、启动开销或设备并发影响。")

if __name__ == "__main__":
    main()
