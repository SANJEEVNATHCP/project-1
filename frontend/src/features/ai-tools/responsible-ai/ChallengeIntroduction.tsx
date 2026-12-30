import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ResponsibleAIChallengeDetail } from "@/types/aiTools"

export function ChallengeIntroduction({ challenge }: { challenge: ResponsibleAIChallengeDetail }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{challenge.title}</CardTitle>
          <Badge variant="outline">
            Challenge {challenge.order_index} of 6 · {challenge.max_points} pts
          </Badge>
        </div>
        <CardDescription className="text-xs">{challenge.introduction}</CardDescription>
      </CardHeader>
      <CardContent className="text-xs text-slate-700">
        <p className="font-semibold text-slate-900">Learning Objectives</p>
        <ul className="mt-1 list-disc pl-4">
          {challenge.learning_objectives.map((o, i) => (
            <li key={i}>{o}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
