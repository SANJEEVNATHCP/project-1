import { CheckCircle2, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AIToolCategoryItem } from "@/types/aiTools"

export function AIToolCategoryCard({
  category,
  selected,
  opened,
  interacted,
  reflected,
  onSelect,
}: {
  category: AIToolCategoryItem
  selected: boolean
  opened: boolean
  interacted: boolean
  reflected: boolean
  onSelect: (categoryId: string) => void
}) {
  return (
    <Card
      className={`transition-colors ${
        selected ? "border-blue-600 bg-blue-50/40" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline">Category {category.order_index}</Badge>
          {reflected ? (
            <Badge variant="success">
              <CheckCircle2 className="mr-1 h-3 w-3" />
              Reflected
            </Badge>
          ) : interacted ? (
            <Badge variant="secondary">Demo Complete</Badge>
          ) : opened ? (
            <Badge variant="secondary">Opened</Badge>
          ) : (
            <Badge variant="outline">Not Started</Badge>
          )}
        </div>
        <CardTitle className="pt-1 text-sm">{category.name}</CardTitle>
        <CardDescription className="text-xs line-clamp-2">{category.introduction}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          type="button"
          size="sm"
          variant={selected ? "default" : "outline"}
          className="w-full"
          onClick={() => onSelect(category.id)}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {selected ? "Exploring" : "Explore Category"}
        </Button>
      </CardContent>
    </Card>
  )
}
