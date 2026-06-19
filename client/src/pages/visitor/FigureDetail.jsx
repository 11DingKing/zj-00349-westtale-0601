import React, { useState, useEffect } from "react";
import {
  Row,
  Col,
  Card,
  Button,
  Typography,
  Tag,
  Image,
  Empty,
  Spin,
  message,
  Breadcrumb,
  Descriptions,
  List,
  Divider,
  Space,
  Tooltip,
} from "antd";
import {
  TeamOutlined,
  LeftOutlined,
  EyeOutlined,
  HistoryOutlined,
  CalendarOutlined,
  UserOutlined,
  HeartOutlined,
  HeartFilled,
  ShareAltOutlined,
} from "@ant-design/icons";
import { useParams, useNavigate, Link } from "react-router-dom";
import { publicApi, personalApi } from "../../api/index.js";
import { formatDate, formatNumber, getVisitorId } from "../../utils/helpers.js";

const { Title, Paragraph, Text } = Typography;

const RELATION_COLORS = {
  同部队: "#1890ff",
  战友: "#52c41a",
  上下级: "#faad14",
  亲属: "#722ed1",
};

function getRelationColor(type) {
  return RELATION_COLORS[type] || "#999";
}

function FigureDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [figure, setFigure] = useState(null);
  const [relations, setRelations] = useState(null);
  const [favorited, setFavorited] = useState(false);

  useEffect(() => {
    loadData();
    loadRelations();
    loadFavoriteStatus();
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await publicApi.getFigure(id);
      setFigure(data);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadRelations = async () => {
    try {
      const data = await personalApi.getFigureRelations(id);
      setRelations(data);
    } catch (err) {
      // 关系加载失败不阻断主流程
    }
  };

  const loadFavoriteStatus = async () => {
    try {
      const visitorId = getVisitorId();
      const data = await personalApi.checkFavorite(visitorId, "figure", id);
      setFavorited(data.favorited);
    } catch (err) {
      // 静默失败
    }
  };

  const toggleFavorite = async () => {
    try {
      const visitorId = getVisitorId();
      if (favorited) {
        await personalApi.removeFavorite({
          visitorId,
          targetType: "figure",
          targetId: parseInt(id),
        });
        setFavorited(false);
        message.success("已取消收藏");
      } else {
        await personalApi.addFavorite({
          visitorId,
          targetType: "figure",
          targetId: parseInt(id),
        });
        setFavorited(true);
        message.success("收藏成功");
      }
    } catch (err) {
      message.error(err.message);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!figure) {
    return (
      <div style={{ padding: 50 }}>
        <Empty description="人物不存在" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px" }}>
      <Breadcrumb style={{ marginBottom: 24 }}>
        <Breadcrumb.Item>
          <Link to="/">首页</Link>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <Link to="/figures">英烈谱</Link>
        </Breadcrumb.Item>
        <Breadcrumb.Item>{figure.name}</Breadcrumb.Item>
      </Breadcrumb>

      <Row gutter={[32, 24]}>
        <Col xs={24} md={8}>
          <Card
            style={{
              borderRadius: 12,
              border: "none",
              overflow: "hidden",
              textAlign: "center",
            }}
            bodyStyle={{ padding: 32 }}
          >
            <div style={{ marginBottom: 20 }}>
              {figure.portrait ? (
                <Image
                  src={figure.portrait}
                  alt={figure.name}
                  width={160}
                  height={160}
                  style={{
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "4px solid #e6f7ff",
                  }}
                  preview={false}
                />
              ) : (
                <div
                  style={{
                    width: 160,
                    height: 160,
                    borderRadius: "50%",
                    background:
                      "linear-gradient(135deg, #52c41a 0%, #389e0d 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto",
                    color: "#fff",
                    fontSize: 64,
                  }}
                >
                  {figure.name[0]}
                </div>
              )}
            </div>

            <Tag
              color="green"
              style={{ fontSize: 14, padding: "4px 16px", marginBottom: 12 }}
            >
              {figure.role}
            </Tag>

            <Title level={2} style={{ marginBottom: 16 }}>
              {figure.name}
            </Title>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 24,
                marginBottom: 24,
              }}
            >
              <div style={{ textAlign: "center" }}>
                <Text
                  type="secondary"
                  style={{ fontSize: 12, display: "block" }}
                >
                  浏览次数
                </Text>
                <Text strong style={{ fontSize: 18 }}>
                  {formatNumber(figure.view_count)}
                </Text>
              </div>
            </div>

            <Button
              type="primary"
              block
              icon={<HistoryOutlined />}
              onClick={() => navigate(`/figure/${id}/storyline`)}
              style={{
                background: "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                border: "none",
              }}
            >
              查看人物故事线
            </Button>

            <Button
              block
              icon={favorited ? <HeartFilled /> : <HeartOutlined />}
              onClick={toggleFavorite}
              style={{
                marginTop: 12,
                borderColor: favorited ? "#c41e3a" : "#d9d9d9",
                color: favorited ? "#c41e3a" : undefined,
              }}
            >
              {favorited ? "已收藏" : "收藏人物"}
            </Button>
          </Card>

          <Card
            style={{ marginTop: 24, borderRadius: 12, border: "none" }}
            bodyStyle={{ padding: 24 }}
          >
            <Descriptions column={1} size="small">
              <Descriptions.Item
                label={
                  <span>
                    <UserOutlined style={{ marginRight: 4 }} /> 姓名
                  </span>
                }
              >
                {figure.name}
              </Descriptions.Item>
              <Descriptions.Item
                label={
                  <span>
                    <CalendarOutlined style={{ marginRight: 4 }} /> 生卒年月
                  </span>
                }
              >
                {figure.birth_date && figure.death_date
                  ? `${formatDate(figure.birth_date)} - ${formatDate(figure.death_date)}`
                  : "不详"}
              </Descriptions.Item>
              <Descriptions.Item
                label={
                  <span>
                    <TeamOutlined style={{ marginRight: 4 }} /> 职务
                  </span>
                }
              >
                {figure.role || "不详"}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Card
            style={{ borderRadius: 12, border: "none" }}
            bodyStyle={{ padding: 32 }}
          >
            <Title level={4} style={{ marginBottom: 16 }}>
              <TeamOutlined style={{ color: "#52c41a", marginRight: 8 }} />
              人物生平
            </Title>
            <Paragraph
              style={{
                fontSize: 16,
                lineHeight: 2.2,
                color: "#333",
                textIndent: "2em",
              }}
            >
              {figure.description}
            </Paragraph>
          </Card>

          {relations && relations.total > 0 && (
            <Card
              style={{ marginTop: 24, borderRadius: 12, border: "none" }}
              bodyStyle={{ padding: 32 }}
              title={
                <Space>
                  <ShareAltOutlined style={{ color: "#c41e3a" }} />
                  <Text strong>人物关系网</Text>
                  <Text type="secondary">（共 {relations.total} 条关联）</Text>
                </Space>
              }
            >
              <div style={{ overflowX: "auto" }}>
                <svg
                  viewBox="0 0 600 460"
                  style={{
                    width: "100%",
                    maxWidth: 600,
                    display: "block",
                    margin: "0 auto",
                  }}
                >
                  {(() => {
                    const cx = 300;
                    const cy = 230;
                    const r = 170;
                    const items = relations.relations;
                    const n = items.length;
                    return items.map((rel, i) => {
                      const angle =
                        n === 1
                          ? -Math.PI / 2
                          : (2 * Math.PI * i) / n - Math.PI / 2;
                      const x = cx + r * Math.cos(angle);
                      const y = cy + r * Math.sin(angle);
                      const color = getRelationColor(rel.relation_type);
                      return (
                        <g key={i}>
                          <line
                            x1={cx}
                            y1={cy}
                            x2={x}
                            y2={y}
                            stroke={color}
                            strokeWidth={2}
                            strokeOpacity={0.5}
                          />
                          <line
                            x1={cx}
                            y1={cy}
                            x2={x}
                            y2={y}
                            stroke="transparent"
                            strokeWidth={20}
                            pointerEvents="stroke"
                          >
                            <title>{`${rel.relation_type}：${rel.description || ""}`}</title>
                          </line>
                        </g>
                      );
                    });
                  })()}
                  {(() => {
                    const cx = 300;
                    const cy = 230;
                    const r = 170;
                    const items = relations.relations;
                    const n = items.length;
                    return items.map((rel, i) => {
                      const angle =
                        n === 1
                          ? -Math.PI / 2
                          : (2 * Math.PI * i) / n - Math.PI / 2;
                      const x = cx + r * Math.cos(angle);
                      const y = cy + r * Math.sin(angle);
                      const color = getRelationColor(rel.relation_type);
                      return (
                        <g
                          key={i}
                          style={{ cursor: "pointer" }}
                          onClick={() => navigate(`/figure/${rel.related_id}`)}
                        >
                          <circle
                            cx={x}
                            cy={y}
                            r={32}
                            fill={color}
                            opacity={0.15}
                          />
                          <circle
                            cx={x}
                            cy={y}
                            r={26}
                            fill="#fff"
                            stroke={color}
                            strokeWidth={2}
                          />
                          <text
                            x={x}
                            y={y + 5}
                            textAnchor="middle"
                            fontSize={16}
                            fill={color}
                            fontWeight="bold"
                          >
                            {rel.name ? rel.name[0] : "?"}
                          </text>
                          <text
                            x={x}
                            y={y + 48}
                            textAnchor="middle"
                            fontSize={13}
                            fill="#333"
                            fontWeight="500"
                          >
                            {rel.name}
                          </text>
                          <text
                            x={x}
                            y={y + 64}
                            textAnchor="middle"
                            fontSize={11}
                            fill={color}
                          >
                            {rel.relation_type}
                          </text>
                        </g>
                      );
                    });
                  })()}
                  <circle
                    cx={300}
                    cy={230}
                    r={42}
                    fill="#c41e3a"
                    opacity={0.15}
                  />
                  <circle
                    cx={300}
                    cy={230}
                    r={34}
                    fill="#fff"
                    stroke="#c41e3a"
                    strokeWidth={3}
                  />
                  <text
                    x={300}
                    y={236}
                    textAnchor="middle"
                    fontSize={20}
                    fill="#c41e3a"
                    fontWeight="bold"
                  >
                    {figure.name ? figure.name[0] : "?"}
                  </text>
                  <text
                    x={300}
                    y={288}
                    textAnchor="middle"
                    fontSize={15}
                    fill="#333"
                    fontWeight="bold"
                  >
                    {figure.name}
                  </text>
                </svg>
              </div>
              <Divider style={{ margin: "16px 0" }} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                {Object.entries(relations.grouped).map(([type, items]) => (
                  <Space key={type} size={4}>
                    <span
                      style={{
                        display: "inline-block",
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: getRelationColor(type),
                      }}
                    />
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      {type}（{items.length}）
                    </Text>
                  </Space>
                ))}
              </div>
              <div style={{ marginTop: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  点击关系网中的人物节点，可跳转查看该人物详情
                </Text>
              </div>
            </Card>
          )}

          {figure.relatedChapters && figure.relatedChapters.length > 0 && (
            <Card
              style={{ marginTop: 24, borderRadius: 12, border: "none" }}
              title={
                <Space>
                  <HistoryOutlined style={{ color: "#c41e3a" }} />
                  <Text strong>相关历史章节</Text>
                  <Text type="secondary">
                    （共 {figure.relatedChapters.length} 个章节）
                  </Text>
                </Space>
              }
              extra={
                <Button
                  type="link"
                  onClick={() => navigate(`/figure/${id}/storyline`)}
                >
                  查看完整故事线
                </Button>
              }
            >
              <List
                dataSource={figure.relatedChapters}
                renderItem={(item) => (
                  <List.Item
                    style={{ cursor: "pointer", padding: "12px 0" }}
                    onClick={() => navigate(`/chapter/${item.id}`)}
                  >
                    <List.Item.Meta
                      title={
                        <Space>
                          <Text strong>{item.title}</Text>
                          <Tag color="blue" style={{ fontSize: 11 }}>
                            {item.storyline_title}
                          </Tag>
                          <Tag color="default" style={{ fontSize: 11 }}>
                            {formatDate(item.date)}
                          </Tag>
                        </Space>
                      }
                      description={
                        <Text
                          type="secondary"
                          ellipsis
                          style={{ fontSize: 13 }}
                        >
                          {item.content}
                        </Text>
                      }
                    />
                  </List.Item>
                )}
              />
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
}

export default FigureDetail;
