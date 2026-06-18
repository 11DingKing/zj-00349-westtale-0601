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
  Input,
  Space,
} from "antd";
import {
  HistoryOutlined,
  SearchOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  ClockCircleOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { publicApi } from "../../api/index.js";
import { formatNumber } from "../../utils/helpers.js";

const { Title, Paragraph, Text } = Typography;
const { Search } = Input;

function Storylines() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [storylines, setStorylines] = useState([]);
  const [filteredStorylines, setFilteredStorylines] = useState([]);
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      setFilteredStorylines(
        storylines.filter(
          (sl) =>
            sl.title.toLowerCase().includes(kw) ||
            (sl.description && sl.description.toLowerCase().includes(kw)),
        ),
      );
    } else {
      setFilteredStorylines(storylines);
    }
  }, [keyword, storylines]);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await publicApi.getStorylines();
      setStorylines(data);
      setFilteredStorylines(data);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading && storylines.length === 0) {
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
          展陈故事线
        </Title>
        <Paragraph
          style={{ color: "rgba(255,255,255,0.8)", fontSize: 16, margin: 0 }}
        >
          多条主线，带您走进那段波澜壮阔的革命岁月
        </Paragraph>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        <Card
          style={{ marginBottom: 24, borderRadius: 12, border: "none" }}
          bodyStyle={{ padding: 20 }}
        >
          <Row gutter={[16, 16]} align="middle">
            <Col xs={24} sm={12} md={8}>
              <Search
                placeholder="搜索故事线标题或描述..."
                allowClear
                enterButton={<SearchOutlined />}
                size="large"
                onSearch={(value) => {
                  setKeyword(value);
                }}
                onChange={(e) => !e.target.value && setKeyword("")}
              />
            </Col>
            <Col xs={24} sm={12} md={16}>
              <Space wrap>
                <Tag
                  color="#c41e3a"
                  style={{ fontSize: 14, padding: "6px 16px" }}
                >
                  共 {filteredStorylines.length} 条故事线
                </Tag>
                <Tag
                  color="blue"
                  style={{ fontSize: 14, padding: "6px 16px" }}
                >
                  {filteredStorylines.reduce(
                    (sum, s) => sum + (s.chapter_count || 0),
                    0,
                  )}{" "}
                  个章节
                </Tag>
                <Tag
                  color="orange"
                  style={{ fontSize: 14, padding: "6px 16px" }}
                >
                  {formatNumber(
                    filteredStorylines.reduce(
                      (sum, s) => sum + (s.total_views || 0),
                      0,
                    ),
                  )}{" "}
                  次浏览
                </Tag>
              </Space>
            </Col>
          </Row>
        </Card>

        {filteredStorylines.length === 0 ? (
          <Empty description="暂无故事线数据" />
        ) : (
          <Row gutter={[24, 24]}>
            {filteredStorylines.map((sl, index) => (
              <Col xs={24} sm={12} md={8} key={sl.id}>
                <Card
                  hoverable
                  style={{ borderRadius: 16, overflow: "hidden" }}
                  bodyStyle={{ padding: 0 }}
                  onClick={() => navigate(`/storyline/${sl.id}`)}
                >
                  <div
                    style={{
                      height: 200,
                      backgroundImage: sl.cover_image
                        ? `url(${sl.cover_image})`
                        : "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: 16,
                        left: 16,
                        background:
                          "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                        color: "#fff",
                        padding: "4px 12px",
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    >
                      故事线 {index + 1}
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        top: 16,
                        right: 16,
                        background: "rgba(0,0,0,0.6)",
                        color: "#fff",
                        padding: "4px 10px",
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    >
                      <EyeOutlined /> {formatNumber(sl.total_views || 0)}
                    </div>
                  </div>
                  <div style={{ padding: 20 }}>
                    <Title level={4} style={{ marginBottom: 8 }}>
                      {sl.title}
                    </Title>
                    <Paragraph
                      ellipsis={{ rows: 2 }}
                      style={{
                        color: "#666",
                        fontSize: 14,
                        marginBottom: 16,
                        minHeight: 42,
                      }}
                    >
                      {sl.description || "暂无描述"}
                    </Paragraph>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Tag color="blue">{sl.chapter_count || 0} 个章节</Tag>
                        <Tag color="default">
                          <ClockCircleOutlined style={{ marginRight: 2 }} />
                          约 {Math.max(5, (sl.chapter_count || 0) * 3)} 分钟
                        </Tag>
                      </div>
                    </div>
                    <div
                      style={{
                        borderTop: "1px solid #f0f0f0",
                        paddingTop: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        点击卡片进入详情
                      </Text>
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlayCircleOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/storyline/${sl.id}`);
                        }}
                        style={{
                          background:
                            "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                          border: "none",
                        }}
                      >
                        开始浏览 <RightOutlined />
                      </Button>
                    </div>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </div>
    </div>
  );
}

export default Storylines;
