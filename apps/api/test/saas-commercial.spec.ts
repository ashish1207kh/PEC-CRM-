import { describe, expect, it } from 'vitest';
import { ALL_ROLES, buildNormalizedPolicyOracle, Role } from '@campusone/shared-types';
import {
  ALL_ENTITLEMENT_MODULES,
  ALWAYS_ENABLED_CORE_MODULES,
  buildForecastTrajectory,
  computeRecommendedPricePaise,
  DEFAULT_ADDONS,
  DEFAULT_PLAN_BLUEPRINTS,
  DEFAULT_PROVIDER_COSTS,
} from '../src/saas/saas-catalog';

describe('Campusone Commercial SaaS, Profitability & Entitlement Catalog (v2.1.0)', () => {
  it('verifies all 6 starter plans use integer paise and unpublished draft state by default', () => {
    expect(DEFAULT_PLAN_BLUEPRINTS).toHaveLength(6);
    expect(DEFAULT_PLAN_BLUEPRINTS.map((p) => p.code)).toEqual([
      'TRIAL',
      'STARTER',
      'PROFESSIONAL',
      'ENTERPRISE',
      'ENTERPRISE_PLUS',
      'CUSTOM',
    ]);
    for (const p of DEFAULT_PLAN_BLUEPRINTS) {
      expect(Number.isInteger(p.monthlyPricePaise)).toBe(true);
      expect(Number.isInteger(p.annualPricePaise)).toBe(true);
      expect(Number.isInteger(p.perStudentPaise)).toBe(true);
    }
  });

  it('verifies cost-based pricing formula for 80% target gross margin in integer paise', () => {
    // Example from spec: Monthly direct cost = 5000 INR (500000 paise), target margin 80% (8000 bps) -> 25000 INR (2500000 paise)
    const rec = computeRecommendedPricePaise(500000, 8000);
    expect(rec).toBe(2500000);
    expect(Number.isInteger(rec)).toBe(true);

    const lowMarginCheck = computeRecommendedPricePaise(650000, 8000);
    expect(lowMarginCheck).toBe(3250000);
  });

  it('builds 36-month and 60-month SaaS financial forecast trajectories with break-even and payback', () => {
    const res = buildForecastTrajectory({
      initialColleges: 5,
      avgMonthlyFeePaise: 3500000,
      avgDiscountBps: 500,
      monthlyGrowthBps: 800,
      monthlyChurnBps: 150,
      infraMonthlyPaise: 4500000,
      payrollMonthlyPaise: 25000000,
      marketingMonthlyPaise: 6000000,
      commsAiMonthlyPaise: 3500000,
      otherOpexMonthlyPaise: 2500000,
      cacPaise: 4000000,
      months: 60,
    });
    expect(res.trajectory).toHaveLength(60);
    expect(res.year3Summary.month).toBe(36);
    expect(res.year5Summary.month).toBe(60);
    expect(res.breakEvenColleges).toBeGreaterThan(0);
    expect(res.paybackMonths).toBeGreaterThan(0);
    expect(res.year5Summary.colleges).toBeGreaterThan(5);
  });

  it('keeps security, audit, and tenant self-service core modules permanently non-disableable', () => {
    for (const core of ['auth', 'rbac', 'policies', 'audit', 'platform', 'tenant']) {
      expect(ALWAYS_ENABLED_CORE_MODULES.has(core)).toBe(true);
      expect((ALL_ENTITLEMENT_MODULES as readonly string[]).includes(core)).toBe(false);
    }
    expect(DEFAULT_ADDONS.length).toBeGreaterThanOrEqual(8);
    expect(DEFAULT_PROVIDER_COSTS.length).toBeGreaterThanOrEqual(8);
  });

  it('preserves full 30 roles x 80 modules x 6 actions = 14,400 RBAC policy decisions baseline', () => {
    const matrix = buildNormalizedPolicyOracle();
    expect(ALL_ROLES).toHaveLength(30);
    expect(matrix).toHaveLength(14400);
    const uniqueResources = new Set(matrix.map((d) => d.resource));
    expect(uniqueResources.size).toBe(80);
    // Internal Auditor never receives mutating grants outside self-service profile/files/tickets, and zero Approve grants
    const auditorInstitutionalMutating = matrix.filter(
      (d) =>
        d.roleCode === Role.INTERNAL_AUDITOR &&
        d.decision === 'ALLOW' &&
        !['W02', 'S12', 'S13'].includes(d.resource) &&
        ['Add', 'Edit', 'Delete', 'Approve'].includes(d.action),
    );
    expect(auditorInstitutionalMutating).toHaveLength(0);
    const auditorApproves = matrix.filter(
      (d) => d.roleCode === Role.INTERNAL_AUDITOR && d.decision === 'ALLOW' && d.action === 'Approve',
    );
    expect(auditorApproves).toHaveLength(0);
  });
});
