import registry from "../content/schools/region-registry.json" with { type: "json" };

export type RegionStatus = "available" | "verifying" | "unavailable";
export type RegionRegistryEntry = Readonly<{
  id: string;
  name: string;
  schoolDataStatus: RegionStatus;
  calculatorStatus: RegionStatus;
  csvPath?: string;
  schoolYear: number;
  displayOrder: number;
}>;

export const regionRegistry = Object.freeze(
  [...registry.regions].sort((a, b) => a.displayOrder - b.displayOrder),
) as readonly RegionRegistryEntry[];

export function getRegionRegistry(): readonly RegionRegistryEntry[] {
  return regionRegistry;
}

export function getDynamicRegionRegistry(
  overrides?: Record<string, "available" | "verifying">
): readonly RegionRegistryEntry[] {
  if (!overrides || Object.keys(overrides).length === 0) {
    return regionRegistry;
  }
  return regionRegistry.map((region) => {
    const override = overrides[region.id];
    if (override && override !== region.schoolDataStatus) {
      return {
        ...region,
        schoolDataStatus: override,
        calculatorStatus: override,
      };
    }
    return region;
  });
}

export function getRegionById(id: string): RegionRegistryEntry | undefined {
  return regionRegistry.find((region) => region.id === id);
}

export function getDynamicRegionById(
  id: string,
  overrides?: Record<string, "available" | "verifying">
): RegionRegistryEntry | undefined {
  const regions = getDynamicRegionRegistry(overrides);
  return regions.find((region) => region.id === id);
}

export function getSchoolDataStatus(id: string): RegionStatus {
  return getRegionById(id)?.schoolDataStatus ?? "unavailable";
}

export function getAvailableSchoolDataRegions(): readonly RegionRegistryEntry[] {
  return regionRegistry.filter((region) => region.schoolDataStatus === "available");
}

export function getUnavailableSchoolDataRegions(): readonly RegionRegistryEntry[] {
  return regionRegistry.filter((region) => region.schoolDataStatus === "unavailable");
}

export function getVerifyingSchoolDataRegions(): readonly RegionRegistryEntry[] {
  return regionRegistry.filter((region) => region.schoolDataStatus === "verifying");
}

export function assertSchoolDataAvailable(id: string): RegionRegistryEntry {
  const region = getRegionById(id);
  if (!region) throw new Error(`Unknown region: ${id}`);
  if (region.schoolDataStatus !== "available") throw new Error(`School data unavailable: ${id}`);
  return region;
}
