import type { ComponentType } from "react"
import { WORKSPACE_BY_TYPE, workspaceTypeFor, type TypeWorkspaceProps, type WorkspaceType } from "../workspaces/typeWorkspaces"
import type { SimulationDetail } from "../types"

/** Frontend registry (Prompts 25–26):
 *  - slug -> bespoke workspace component (optional override per simulation)
 *  - otherwise the shared Type A–F workspace for the simulation's category. */
const registry = new Map<string, ComponentType>()

export function registerSimulationWorkspace(slug: string, component: ComponentType) {
  registry.set(slug, component)
}

export function getSimulationWorkspace(slug: string): ComponentType | undefined {
  return registry.get(slug)
}

export function workspaceForSimulation(s: SimulationDetail): ComponentType<TypeWorkspaceProps> {
  return (WORKSPACE_BY_TYPE[workspaceTypeFor(s)] as unknown) as ComponentType<TypeWorkspaceProps>
}

export type { WorkspaceType }
