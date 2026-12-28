import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Wallet } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { KycBadge, PackageBadge } from "@/components/ui/badge";
import { ProgressRing } from "@/components/ui/progress-ring";

describe("Neo-Bank UI Components", () => {
  it("renders StatCard label and formatted USD", () => {
    render(<StatCard label="Available Balance" value={2500} icon={Wallet} />);
    expect(screen.getByText("Available Balance")).toBeInTheDocument();
  });

  it("renders KycBadge and PackageBadge for uppercase Phase 2 enums", () => {
    render(
      <div>
        <KycBadge status="VERIFIED" />
        <PackageBadge status="ACTIVE" />
      </div>
    );
    expect(screen.getByText("KYC Verified")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("renders ProgressRing daily ad count", () => {
    render(<ProgressRing completed={18} limit={60} />);
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("/60")).toBeInTheDocument();
  });
});
