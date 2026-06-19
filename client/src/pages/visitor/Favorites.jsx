import React, { useState, useEffect, useCallback } from "react";
import {
  Row,
  Col,
  Card,
  Typography,
  Tag,
  Empty,
  Spin,
  message,
  Tabs,
  Popconfirm,
  Space,
} from "antd";
import {
  HeartFilled,
  PlayCircleOutlined,
  UserOutlined,
  FileTextOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { personalApi } from "../../api/index.js";
import { getVisitorId, formatDateTime } from "../../utils/helpers.js";

const { Title, Paragraph, Text } = Typography;

function Favorites() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("chapter");
  const [loading, setLoading] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const visitorId = getVisitorId();

  const loadData = useCallback(
    async (tab) => {
      setLoading(true);
      try {
        const data = await personalApi.getFavorites(visitorId, tab);
        setFavorites(data.list || []);
      } catch (err) {
        message.error(err.message);
      } finally {
        setLoading(false);
      }
    },
    [visitorId],
  );

  useEffect(() => {
    loadData(activeTab);
  }, [activeTab, loadData]);

  const removeFavorite = async (targetType, targetId) => {
    try {
      await personalApi.removeFavorite({
        visitorId,
        targetType,
        targetId,
      });
      message.success("已取消收藏");
      setFavorites((prev) => prev.filter((f) => f.target_id !== targetId));
    } catch (err) {
      message.error(err.message);
    }
  };

  const renderChapterList = () => {
    if (loading) {
      return (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spin size="large" />
        </div>
      );
    }
    if (favorites.length === 0) {
      return (
        <Empty description="还没有收藏章节，去故事线里发现感兴趣的内容吧" />
      );
    }
    return (
      <Row gutter={[16, 16]}>
        {favorites.map((fav) => {
          const c = fav.target;
          if (!c) return null;
          return (
            <Col xs={24} sm={12} md={8} key={fav.id}>
              <Card
                hoverable
                size="small"
                style={{ borderRadius: 10 }}
                actions={[
                  <PlayCircleOutlined
                    key="view"
                    onClick={() => navigate(`/chapter/${c.id}`)}
                  />,
                  <Popconfirm
                    key="remove"
                    title="确定取消收藏？"
                    onConfirm={() => removeFavorite("chapter", c.id)}
                  >
                    <DeleteOutlined style={{ color: "#ff4d4f" }} />
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  title={
                    <span onClick={() => navigate(`/chapter/${c.id}`)}>
                      {c.title}
                    </span>
                  }
                  description={
                    <Space direction="vertical" size={4}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {c.storyline_title} · {c.date}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        收藏于 {formatDateTime(fav.created_at)}
                      </Text>
                    </Space>
                  }
                />
              </Card>
            </Col>
          );
        })}
      </Row>
    );
  };

  const renderFigureList = () => {
    if (loading) {
      return (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Spin size="large" />
        </div>
      );
    }
    if (favorites.length === 0) {
      return (
        <Empty description="还没有收藏人物，去人物馆里发现感兴趣的人物吧" />
      );
    }
    return (
      <Row gutter={[16, 16]}>
        {favorites.map((fav) => {
          const f = fav.target;
          if (!f) return null;
          return (
            <Col xs={24} sm={12} md={8} key={fav.id}>
              <Card
                hoverable
                size="small"
                style={{ borderRadius: 10 }}
                actions={[
                  <UserOutlined
                    key="view"
                    onClick={() => navigate(`/figure/${f.id}`)}
                  />,
                  <Popconfirm
                    key="remove"
                    title="确定取消收藏？"
                    onConfirm={() => removeFavorite("figure", f.id)}
                  >
                    <DeleteOutlined style={{ color: "#ff4d4f" }} />
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  avatar={
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        background: f.portrait
                          ? `url(${f.portrait})`
                          : "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#fff",
                        fontSize: 18,
                      }}
                    >
                      {!f.portrait && f.name ? f.name[0] : ""}
                    </div>
                  }
                  title={
                    <span onClick={() => navigate(`/figure/${f.id}`)}>
                      {f.name}
                    </span>
                  }
                  description={
                    <Space direction="vertical" size={4}>
                      <Tag color="red">{f.role || "历史人物"}</Tag>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        收藏于 {formatDateTime(fav.created_at)}
                      </Text>
                    </Space>
                  }
                />
              </Card>
            </Col>
          );
        })}
      </Row>
    );
  };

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
        <HeartFilled style={{ fontSize: 48, marginBottom: 16 }} />
        <Title level={2} style={{ color: "#fff", marginBottom: 8 }}>
          我的收藏
        </Title>
        <Paragraph
          style={{ color: "rgba(255,255,255,0.8)", fontSize: 16, margin: 0 }}
        >
          收藏感兴趣的章节与人物，随时快速回看
        </Paragraph>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          centered
          size="large"
          items={[
            {
              key: "chapter",
              label: (
                <span>
                  <FileTextOutlined /> 章节收藏
                </span>
              ),
              children: renderChapterList(),
            },
            {
              key: "figure",
              label: (
                <span>
                  <UserOutlined /> 人物收藏
                </span>
              ),
              children: renderFigureList(),
            },
          ]}
        />
      </div>
    </div>
  );
}

export default Favorites;
