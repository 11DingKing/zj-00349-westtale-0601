import React, { useState, useEffect } from "react";
import {
  Row,
  Col,
  Card,
  Button,
  Typography,
  Tag,
  Empty,
  Spin,
  message,
  Timeline,
  Space,
} from "antd";
import {
  HistoryOutlined,
  PlayCircleOutlined,
  RightOutlined,
  EyeOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { personalApi } from "../../api/index.js";
import { getVisitorId, formatDateTime } from "../../utils/helpers.js";

const { Title, Paragraph, Text } = Typography;

function Footprint() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [footprints, setFootprints] = useState([]);
  const [lastChapter, setLastChapter] = useState(null);
  const visitorId = getVisitorId();

  useEffect(() => {
    loadData();
  }, [visitorId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [list, last] = await Promise.all([
        personalApi.getFootprints(visitorId),
        personalApi.getLastFootprint(visitorId),
      ]);
      setFootprints(list.list || []);
      setLastChapter(last);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          background: "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
          color: "#fff",
          padding: "60px 24px",
          textAlign: "center",
        }}
      >
        <HistoryOutlined style={{ fontSize: 48, marginBottom: 16 }} />
        <Title level={2} style={{ color: "#fff", marginBottom: 8 }}>
          浏览足迹
        </Title>
        <Paragraph
          style={{ color: "rgba(255,255,255,0.8)", fontSize: 16, margin: 0 }}
        >
          记录您看过的章节，随时继续未完的探索
        </Paragraph>
      </div>

      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "40px 24px" }}>
        {lastChapter && (
          <Card
            style={{
              marginBottom: 24,
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #fff5f5 0%, #fff0f0 100%)",
              borderLeft: "4px solid #c41e3a",
            }}
            bodyStyle={{ padding: 24 }}
          >
            <Row align="middle" gutter={[16, 16]}>
              <Col flex="auto">
                <Space direction="vertical" size={4}>
                  <Tag color="#c41e3a" style={{ marginBottom: 4 }}>
                    <ClockCircleOutlined /> 继续观看
                  </Tag>
                  <Title level={4} style={{ margin: 0 }}>
                    {lastChapter.title}
                  </Title>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    <EnvironmentOutlined /> {lastChapter.storyline_title} ·{" "}
                    {lastChapter.date}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    上次浏览：{formatDateTime(lastChapter.viewed_at)}
                  </Text>
                </Space>
              </Col>
              <Col>
                <Button
                  type="primary"
                  size="large"
                  icon={<PlayCircleOutlined />}
                  onClick={() => navigate(`/chapter/${lastChapter.chapter_id}`)}
                  style={{
                    background:
                      "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                    border: "none",
                  }}
                >
                  继续阅读 <RightOutlined />
                </Button>
              </Col>
            </Row>
          </Card>
        )}

        <Card style={{ borderRadius: 12, border: "none" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 24,
            }}
          >
            <Title level={4} style={{ margin: 0 }}>
              浏览历史
            </Title>
            <Tag color="blue">共 {footprints.length} 条足迹</Tag>
          </div>

          {footprints.length === 0 ? (
            <Empty description="还没有浏览记录，去故事线里开启探索之旅吧">
              <Button
                type="primary"
                onClick={() => navigate("/storylines")}
                style={{
                  background:
                    "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                  border: "none",
                }}
              >
                浏览故事线
              </Button>
            </Empty>
          ) : (
            <Timeline
              items={footprints.map((fp, index) => ({
                color: index === 0 ? "red" : "gray",
                dot:
                  index === 0 ? (
                    <EyeOutlined style={{ fontSize: 16, color: "#c41e3a" }} />
                  ) : undefined,
                children: (
                  <div
                    style={{
                      cursor: "pointer",
                      padding: "8px 0",
                    }}
                    onClick={() => navigate(`/chapter/${fp.chapter_id}`)}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <div>
                        <Text strong style={{ fontSize: 15 }}>
                          {fp.title}
                        </Text>
                        <div style={{ marginTop: 4 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            <EnvironmentOutlined /> {fp.storyline_title} ·{" "}
                            {fp.date}
                          </Text>
                        </div>
                      </div>
                      <Space direction="vertical" size={0} align="end">
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDateTime(fp.viewed_at)}
                        </Text>
                        {index === 0 && (
                          <Tag color="red" style={{ fontSize: 11 }}>
                            最近
                          </Tag>
                        )}
                      </Space>
                    </div>
                  </div>
                ),
              }))}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

export default Footprint;
