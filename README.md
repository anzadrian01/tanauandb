# Tanauan City BPLO Unified Portal

A new unified BPLO system for **Tanauan City, Batangas, Philippines**.

This repository is the destination for the new Tanauan City implementation. The legacy `BPLO-DB-and-Mapping` repository is a read-only reference for recovering workflows and understanding existing integrations; it is not the target for new development.

## Project principles

- Build a unified, role-aware portal while preserving useful existing BPLO workflows.
- Keep operational records in an appropriately access-controlled data store; this repository contains application source and non-sensitive documentation only.
- Enforce authentication, authorization, validation, and audit logging on the server for every protected operation.
- Store photographs and documents in protected storage and keep references/metadata in operational records.
- Preserve stable business and inspection identifiers during any approved migration.
- Keep the existing production system running until the replacement has passed validation and user acceptance.

## Audit-first delivery plan

1. Inventory legacy modules, APIs, Apps Script deployments, spreadsheets, and Drive integrations.
2. Inspect the five approved operational spreadsheet exports and map their schemas and relationships.
3. Define the master data model, access roles, permissions, and audit requirements.
4. Establish the application architecture and design system.
5. Implement backend services and migrate modules incrementally.
6. Test data integrity, permissions, workflows, and reports.
7. Run parallel validation, obtain approval, and only then plan cutover.

## Initial modules to assess

- Unified dashboard and business registry
- Daily inspections and inspector assignments
- Field inspections, mapping, GPS, and photo records
- Gas price inspections
- Management and reporting
- Zonal values, tax codes, procedures, and FAQs
- Reference search and JhaimsDroid assistant (implementation audited from source and deployed site)

## Security and repository handling

**This repository is currently public.** Do not commit personal information, business-owner records, inspection records, GPS coordinates, photographs, API keys, passwords, service-account credentials, private deployment URLs, or production exports. Use secrets management for credentials and protected storage for operational data. Consider changing repository visibility before adding implementation details that should not be public.

## Status

Project initialized. Legacy code review and operational data audit are in progress. No legacy production assets or data sources are modified by this repository initialization.

## Working baseline (Tanauan copy of the BPLO app)

This repository contains the Tanauan City BPLO portal, with the legacy `BPLO-DB-and-Mapping` repository used only as a read-only structural reference (portal, field inspection map, gas price inspection, boss dashboard, daily dashboard, zonal values, tax code, procedures, FAQs, reference search, JhaimsDroid assistant, initial business assessment).

No Calamba business records or city-specific rates are approved for use in Tanauan. Operational data sources and credentials must be configured from Tanauan-owned workbooks and services only. Reference datasets (zonal values and revenue-code entries) must be populated from current Tanauan City source documents before being treated as authoritative. See `SETUP-TANAUAN.md`.
