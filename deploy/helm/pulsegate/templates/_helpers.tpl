{{- define "pulsegate.labels" -}}
app.kubernetes.io/part-of: pulsegate
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}
