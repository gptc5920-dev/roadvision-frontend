import { Link } from "react-router-dom";
import { MetricCard, Panel, StatusBadge } from "../../components/ui/Page";
import {
  ErrorBlock,
  LoadingBlock,
  EmptyState,
} from "../../components/ui/Feedback";
import { useApi } from "../../hooks/useApi";
import { endpoints } from "../../services/api";
import { formatDate, formatNumber } from "../../utils/format";
import { Icon } from "../../components/icons/Icon";

export function DashboardPage() {
  const { data, loading, error, reload } = useApi(endpoints.overview);
  return (
    <div className="page dashboard-page">
      {error ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : loading ? (
        <LoadingBlock />
      ) : (
        <>
          <section className="metric-grid">
            <MetricCard
              label="Open reports"
              value={formatNumber(data.metrics.openReports)}
              detail={`${data.metrics.criticalReports} critical`}
              tone="orange"
              icon="alert"
              to="/app/reports"
              action="View all reports"
            />
            <MetricCard
              label="Confirmed defects"
              value={formatNumber(data.metrics.confirmedDefects)}
              detail={`${data.metrics.unresolvedDefects} awaiting review`}
              tone="green"
              icon="check"
              to="/app/detections"
              action="View defect inventory"
            />
            <MetricCard
              label="Fleet online"
              value={formatNumber(data.metrics.onlineVehicles)}
              detail={`${data.metrics.averageFleetFps} average FPS`}
              tone="blue"
              icon="camera"
              to="/app/fleet"
              action="View fleet cameras"
            />
            <MetricCard
              label="Reports recorded"
              value={formatNumber(data.metrics.reports)}
              detail="All-time field inventory"
              tone="slate"
              icon="map"
              to="/app/reports"
              action="View all reports"
            />
          </section>
          <div className="dashboard-grid">
            <Panel title="City load" copy="Current report volume by city">
              <div className="bar-list">
                {data.cityCounts.length ? (
                  data.cityCounts.map((item) => (
                    <div className="bar-list__row" key={item.city}>
                      <span>{item.city || "Unassigned"}</span>
                      <div>
                        <i
                          style={{
                            width: `${Math.max(8, (item.total / Math.max(...data.cityCounts.map((row) => row.total))) * 100)}%`,
                          }}
                        />
                      </div>
                      <strong>{item.total}</strong>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="No city data"
                    copy="Connect survey cameras to start collecting road reports."
                    to="/app/fleet"
                    actionLabel="View fleet cameras"
                  />
                )}
              </div>
            </Panel>
            <Panel
              title="Recent reports"
              actions={
                <Link className="text-link" to="/app/map">
                  View map
                </Link>
              }
            >
              <div className="record-list">
                {data.recentReports.length ? (
                  data.recentReports.map((report) => (
                    <Link
                      key={report.id}
                      className="record-list__link"
                      to={`/app/analyzer?report=${report.id}`}
                    >
                      <span
                        className={`record-dot record-dot--${report.severity}`}
                      />
                      <div>
                        <strong>{report.city}</strong>
                        <p>{report.notes || report.deviceId}</p>
                        <span className="record-list__action">
                          Open video analysis <Icon name="arrow" size={14} />
                        </span>
                      </div>
                      <div>
                        <StatusBadge value={report.status} />
                        <small>{formatDate(report.detectedAt)}</small>
                      </div>
                    </Link>
                  ))
                ) : (
                  <EmptyState
                    title="No reports yet"
                    copy="Check your fleet cameras to begin receiving road reports."
                    to="/app/fleet"
                    actionLabel="View fleet cameras"
                  />
                )}
              </div>
            </Panel>
          </div>
          <Panel
            title="Recent analysis runs"
            copy="Latest video processing activity"
            actions={
              <Link className="text-link" to="/app/analyzer">
                All analyses <Icon name="arrow" size={15} />
              </Link>
            }
          >
            <div className="analysis-list">
              {data.recentAnalyses.length ? (
                data.recentAnalyses.map((analysis) => (
                  <Link
                    key={analysis.id}
                    to={`/app/analyzer?analysis=${analysis.id}`}
                  >
                    <span className="analysis-file-icon">MP4</span>
                    <div>
                      <strong>{analysis.name}</strong>
                      <p>
                        {analysis.roadSection || "Road section not assigned"} ·{" "}
                        {formatDate(analysis.createdAt)}
                      </p>
                    </div>
                    <StatusBadge value={analysis.status} />
                    <b>{analysis.uniquePotholes} defects</b>
                  </Link>
                ))
              ) : (
                <EmptyState
                  icon="video"
                  title="No analysis runs"
                  copy="Upload survey footage to start the first analysis."
                  to="/app/analyzer"
                  actionLabel="Analyze footage"
                />
              )}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
