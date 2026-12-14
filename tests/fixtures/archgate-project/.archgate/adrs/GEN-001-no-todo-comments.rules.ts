/// <reference path="../rules.d.ts" />

export default {
  rules: {
    "no-todo": {
      description: "Source files must not contain TODO comments",
      severity: "error",
      async check(ctx) {
        for (const file of ctx.scopedFiles) {
          for (const m of await ctx.grep(file, /TODO/u)) {
            ctx.report.violation({
              message: "TODO comment found",
              file: m.file,
              line: m.line,
              fix: "Remove the TODO and open an issue instead",
            });
          }
        }
      },
    },
  },
} satisfies RuleSet;
